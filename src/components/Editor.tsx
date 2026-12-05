import MonacoEditor, { type BeforeMount } from '@monaco-editor/react'
import { useCallback, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import Terminal from './Terminal'
import './Editor.css'

// Thème « cosmos » : le fond de Monaco est transparent pour laisser voir les étoiles
const definirTheme: BeforeMount = (monaco) => {
    monaco.editor.defineTheme('cosmos', {
        base: 'vs-dark',
        inherit: true,
        rules: [],
        colors: {
            'editor.background': '#00000000',
            'editorGutter.background': '#00000000',
            'editor.lineHighlightBackground': '#7c5cff1f',
            'editor.lineHighlightBorder': '#00000000',
            'editorLineNumber.foreground': '#5d6396',
            'editorLineNumber.activeForeground': '#b9c2ff',
            'editorCursor.foreground': '#7df9ff',
            'editor.selectionBackground': '#7c5cff55',
            'editorIndentGuide.background1': '#ffffff12',
        },
    })
}

const OPTIONS_EDITEUR = {
    minimap: { enabled: false },
    fontSize: 15,
    lineHeight: 24,
    fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace",
    fontLigatures: true,
    padding: { top: 16, bottom: 16 },
    scrollBeyondLastLine: false,
    smoothScrolling: true,
    cursorBlinking: 'phase',
    cursorSmoothCaretAnimation: 'on',
    renderLineHighlight: 'all',
    automaticLayout: true,
} as const

// Une exécution = le code figé au moment du clic + un numéro (changer le numéro relance tout)
type Execution = { code: string; numero: number }

export default function Editor(){
    const [code , setCode] = useState('DEBUT\n\nFIN')
    const [execution , setExecution] = useState<Execution | null>(null)

    const flotteRef = useRef<HTMLDivElement>(null)
    const carteRef = useRef<HTMLDivElement>(null)
    const refletRef = useRef<HTMLDivElement>(null)
    const trame = useRef(0)
    const cible = useRef({ rx: 0, ry: 0, gx: 480, gy: 0 })

    // Clic sur Exécuter : on ouvre le terminal avec une copie du code actuel
    function lancer() {
        setExecution((e) => ({ code, numero: (e?.numero ?? 0) + 1 }))
    }
    const relancer = useCallback(() => {
        setExecution((e) => (e ? { ...e, numero: e.numero + 1 } : e))
    }, [])
    const fermer = useCallback(() => setExecution(null), [])

    // --- effet 3D : la carte s'incline vers la souris ---
    // Pas de variables CSS ici : une variable modifiée sur la carte obligerait le navigateur
    // à recalculer le style de tout ce qu'elle contient (donc de tout Monaco) à chaque mouvement.
    // On écrit directement la transformation, au maximum une fois par image.
    // Au-dessus de l'éditeur la carte se redresse : Monaco a besoin d'une surface plane
    // pour placer correctement le curseur et les sélections.
    function planifier() {
        if (trame.current) return
        trame.current = requestAnimationFrame(() => {
            trame.current = 0
            const { rx, ry, gx, gy } = cible.current
            if (carteRef.current) {
                carteRef.current.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`
            }
            if (refletRef.current) {
                refletRef.current.style.transform = `translate(${gx - 300}px, ${gy - 300}px)`
            }
        })
    }

    function redresser() {
        cible.current = { ...cible.current, rx: 0, ry: 0 }
        planifier()
    }

    function incliner(e: ReactPointerEvent<HTMLDivElement>) {
        const zone = flotteRef.current
        if (!zone) return

        if ((e.target as Element).closest('.cosmos-editeur')) {
            redresser()
            return
        }

        const r = zone.getBoundingClientRect()
        const px = (e.clientX - r.left) / r.width
        const py = (e.clientY - r.top) / r.height
        cible.current = {
            rx: (0.5 - py) * 12,
            ry: (px - 0.5) * 16,
            gx: px * r.width,
            gy: py * r.height,
        }
        planifier()
    }

    return(
        <div className="cosmos-scene">
            <div
                className="cosmos-flotte"
                ref={flotteRef}
                onPointerMove={incliner}
                onPointerLeave={redresser}
            >
                <div className="cosmos-carte" ref={carteRef}>
                    <div className="cosmos-anneau" aria-hidden="true" />
                    <div className="cosmos-verre">
                        <div className="cosmos-reflet" ref={refletRef} aria-hidden="true" />
                        <header className="cosmos-barre">
                            <span className="cosmos-points" aria-hidden="true">
                                <i /><i /><i />
                            </span>
                            <span className="cosmos-nom">programme.algo</span>
                            <span className="cosmos-statut" data-actif={execution !== null}>
                                {execution ? 'En vol…' : 'En orbite'}
                            </span>
                        </header>

                        <div className="cosmos-editeur">
                            <MonacoEditor
                                height="340px"
                                theme="cosmos"
                                beforeMount={definirTheme}
                                options={OPTIONS_EDITEUR}
                                loading={<p className="cosmos-vide">Chargement de l'éditeur…</p>}
                                value={code}
                                onChange={(value)=> setCode(value ?? '')}
                            />
                        </div>

                        <div className="cosmos-actions">
                            <button
                                type="button"
                                className="cosmos-lancer"
                                onClick={lancer}
                            >
                                <span className="cosmos-lancer-face">▶ Exécuter</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {execution && (
                <Terminal
                    key={execution.numero}
                    code={execution.code}
                    onClose={fermer}
                    onRelancer={relancer}
                />
            )}
        </div>
    )
}