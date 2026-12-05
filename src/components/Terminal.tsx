import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { runCode, type Resultat } from '../api/run'
import './Terminal.css'

type Etat =
    | { type: 'chargement'; sortie: string }
    | { type: 'attente'; sortie: string } // le programme attend une saisie (LIRE)
    | { type: 'termine'; sortie: string }
    | { type: 'erreur'; sortie: string; message: string }

type Props = {
    code: string
    onClose: () => void
    onRelancer: () => void
}

function versEtat(r: Resultat): Etat {
    if (r.error) return { type: 'erreur', sortie: r.output, message: r.error }
    if (r.awaiting_input) return { type: 'attente', sortie: r.output }
    return { type: 'termine', sortie: r.output }
}

function messageErreur(e: unknown): string {
    return e instanceof Error ? e.message : 'Une erreur inattendue est survenue'
}

export default function Terminal({ code, onClose, onRelancer }: Props) {
    const [etat, setEtat] = useState<Etat>({ type: 'chargement', sortie: '' })
    const [reponses, setReponses] = useState<string[]>([]) // ce que l'utilisateur a déjà tapé
    const [saisie, setSaisie] = useState('')

    const corpsRef = useRef<HTMLDivElement>(null)
    const champRef = useRef<HTMLInputElement>(null)
    const actif = useRef(true)

    // 1) Première exécution, dès l'ouverture de la fenêtre.
    useEffect(() => {
        let annule = false
        runCode(code, [], true)
            .then((r) => {
                if (!annule) setEtat(versEtat(r))
            })
            .catch((e) => {
                if (!annule) setEtat({ type: 'erreur', sortie: '', message: messageErreur(e) })
            })
        return () => {
            annule = true
        }
    }, [code])

    // Pour ignorer une réponse qui arriverait après la fermeture de la fenêtre
    useEffect(() => {
        actif.current = true
        return () => {
            actif.current = false
        }
    }, [])

    // Échap ferme la fenêtre ; la page derrière ne défile plus
    useEffect(() => {
        const touche = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose()
        }
        document.addEventListener('keydown', touche)
        const avant = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        return () => {
            document.removeEventListener('keydown', touche)
            document.body.style.overflow = avant
        }
    }, [onClose])

    // Toujours voir la dernière ligne, et placer le curseur dans le champ quand une saisie est demandée
    useEffect(() => {
        const corps = corpsRef.current
        if (corps) corps.scrollTop = corps.scrollHeight
        if (etat.type === 'attente') champRef.current?.focus()
    }, [etat])

    // 2) L'utilisateur valide une saisie : on rejoue le programme avec une saisie de plus.
    //    Le serveur n'a pas de « session » : il recalcule tout depuis le début, le résultat est toujours le même.
    async function repondre(e: FormEvent<HTMLFormElement>) {
        e.preventDefault()
        if (etat.type !== 'attente') return

        const nouvelles = [...reponses, saisie]
        setReponses(nouvelles)
        setSaisie('')
        setEtat({ type: 'chargement', sortie: etat.sortie })

        try {
            const resultat = await runCode(code, nouvelles, true)
            if (actif.current) setEtat(versEtat(resultat))
        } catch (err) {
            if (actif.current) setEtat({ type: 'erreur', sortie: etat.sortie, message: messageErreur(err) })
        }
    }

    return createPortal(
        <div className="terminal-fond">
            <div className="terminal-fenetre" role="dialog" aria-modal="true" aria-label="Terminal d'exécution">
                <header className="terminal-barre">
                    <span className="terminal-points" aria-hidden="true">
                        <i /><i /><i />
                    </span>
                    <span className="terminal-nom">terminal — programme.algo</span>
                    <button type="button" className="terminal-x" onClick={onClose} aria-label="Fermer le terminal">
                        ✕
                    </button>
                </header>

                <div className="terminal-corps" ref={corpsRef} aria-live="polite">
                    {etat.sortie && <pre className="terminal-sortie">{etat.sortie}</pre>}

                    {etat.type === 'attente' && (
                        <form className="terminal-saisie" onSubmit={repondre}>
                            <label htmlFor="terminal-champ" className="terminal-prompt">›</label>
                            <input
                                id="terminal-champ"
                                ref={champRef}
                                value={saisie}
                                onChange={(e) => setSaisie(e.target.value)}
                                autoComplete="off"
                                spellCheck={false}
                                aria-label="Saisie demandée par le programme"
                            />
                        </form>
                    )}
                    {etat.type === 'chargement' && <p className="terminal-info">…</p>}
                    {etat.type === 'erreur' && (
                        <pre className="terminal-erreur" role="alert">{etat.message}</pre>
                    )}
                    {etat.type === 'termine' && <p className="terminal-fin">✓ Programme terminé</p>}
                </div>

                <footer className="terminal-pied">
                    <button
                        type="button"
                        className="terminal-bouton"
                        onClick={onRelancer}
                        disabled={etat.type === 'chargement'}
                    >
                        ↻ Relancer
                    </button>
                    <span className="terminal-aide">
                        {etat.type === 'attente' ? 'Entrée pour valider' : 'Échap pour fermer'}
                    </span>
                    <button type="button" className="terminal-bouton" onClick={onClose}>
                        Fermer
                    </button>
                </footer>
            </div>
        </div>,
        document.body,
    )
}