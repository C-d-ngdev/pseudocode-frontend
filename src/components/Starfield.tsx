import { useEffect, useRef } from 'react'

type Etoile = {
    x: number // position horizontale, de -1 à 1
    y: number // position verticale, de -1 à 1
    z: number // profondeur : 1 = très loin, 0 = collée à l'écran
    palette: number // indice de couleur dans PALETTE
    phase: number // décale le scintillement de chaque étoile
    vitesseScintillement: number
}

type Filante = { x: number; y: number; vx: number; vy: number; vie: number }

// Couleurs prédéfinies : le canvas n'a pas à relire une chaîne de couleur différente
// pour chaque étoile à chaque image (la transparence passe par globalAlpha).
const PALETTE = [
    'hsl(190, 85%, 85%)',
    'hsl(215, 85%, 87%)',
    'hsl(245, 85%, 88%)',
    'hsl(270, 85%, 88%)',
    'hsl(295, 85%, 88%)',
    'hsl(0, 0%, 96%)',
]

const NOMBRE_MAX = 520
const VITESSE = 0.06 // profondeur parcourue par seconde : les étoiles filent vers nous

function nouvelleEtoile(partout: boolean, palette = Math.floor(Math.random() * PALETTE.length)): Etoile {
    return {
        x: Math.random() * 2 - 1,
        y: Math.random() * 2 - 1,
        // au démarrage on remplit tout l'espace, ensuite les étoiles repartent du fond
        z: partout ? 0.15 + Math.random() * 0.85 : 0.85 + Math.random() * 0.15,
        palette,
        phase: Math.random() * Math.PI * 2,
        vitesseScintillement: 1.2 + Math.random() * 3,
    }
}

export default function Starfield() {
    const canvasRef = useRef<HTMLCanvasElement>(null)

    useEffect(() => {
        const canvas = canvasRef.current
        const ctx = canvas?.getContext('2d')
        if (!canvas || !ctx) return

        const reduireMouvement = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        const ratio = Math.min(window.devicePixelRatio || 1, 1.5)

        let largeur = 0
        let hauteur = 0
        let cameraX = 0
        let cameraY = 0
        let sourisX = 0
        let sourisY = 0
        let frame = 0
        let dernierTemps = performance.now()
        let prochaineFilante = 2 + Math.random() * 3
        let modeLeger = false

        // moins d'étoiles sur les petits écrans ; triées par couleur pour changer de couleur le moins souvent possible
        const nombre = Math.min(NOMBRE_MAX, Math.round((window.innerWidth * window.innerHeight) / 3500))
        const etoiles = Array.from({ length: nombre }, () => nouvelleEtoile(true)).sort(
            (a, b) => a.palette - b.palette,
        )
        const filantes: Filante[] = []

        const dessiner = (t: number, dt: number) => {
            ctx.clearRect(0, 0, largeur, hauteur)

            // la caméra suit doucement la souris : les étoiles proches bougent plus que les lointaines
            cameraX += (sourisX * 0.12 - cameraX) * 0.05
            cameraY += (sourisY * 0.12 - cameraY) * 0.05

            const cx = largeur / 2
            const cy = hauteur / 2
            const echelle = Math.max(largeur, hauteur) * 0.5
            const angle = t * 0.012 // le ciel tourne très lentement
            const cos = Math.cos(angle)
            const sin = Math.sin(angle)
            const effets = !modeLeger && !reduireMouvement
            let paletteCourante = -1

            for (const e of etoiles) {
                e.z -= VITESSE * dt

                const rx = e.x * cos - e.y * sin - cameraX
                const ry = e.x * sin + e.y * cos - cameraY
                const px = cx + (rx / e.z) * echelle
                const py = cy + (ry / e.z) * echelle

                if (e.z < 0.03 || px < -20 || px > largeur + 20 || py < -20 || py > hauteur + 20) {
                    Object.assign(e, nouvelleEtoile(false, e.palette))
                    continue
                }

                if (e.palette !== paletteCourante) {
                    paletteCourante = e.palette
                    ctx.fillStyle = PALETTE[e.palette]
                    ctx.strokeStyle = PALETTE[e.palette]
                }

                const proche = 1 - e.z
                const scintillement = 0.55 + 0.45 * Math.sin(t * e.vitesseScintillement + e.phase)
                const rayon = 0.4 + proche * 1.9
                const alpha = Math.min(1, (0.25 + 0.75 * proche) * scintillement * 1.25)
                ctx.globalAlpha = alpha

                // petite traînée pour les étoiles proches : sensation de vitesse
                if (effets && proche > 0.45) {
                    const zAvant = e.z + VITESSE * 0.08
                    ctx.lineWidth = rayon * 0.9
                    ctx.beginPath()
                    ctx.moveTo(cx + (rx / zAvant) * echelle, cy + (ry / zAvant) * echelle)
                    ctx.lineTo(px, py)
                    ctx.stroke()
                }

                ctx.beginPath()
                ctx.arc(px, py, rayon, 0, Math.PI * 2)
                ctx.fill()

                // les plus brillantes ont un halo et une croix de lumière qui pulsent
                if (effets && proche > 0.6 && scintillement > 0.8) {
                    ctx.globalAlpha = alpha * 0.18
                    ctx.beginPath()
                    ctx.arc(px, py, rayon * 4, 0, Math.PI * 2)
                    ctx.fill()

                    ctx.globalAlpha = alpha
                    const longueur = rayon * (4 + 6 * scintillement)
                    ctx.lineWidth = 0.7
                    ctx.beginPath()
                    ctx.moveTo(px - longueur, py)
                    ctx.lineTo(px + longueur, py)
                    ctx.moveTo(px, py - longueur)
                    ctx.lineTo(px, py + longueur)
                    ctx.stroke()
                }
            }

            ctx.globalAlpha = 1
            if (reduireMouvement) return

            // étoiles filantes
            prochaineFilante -= dt
            if (prochaineFilante <= 0) {
                prochaineFilante = 3 + Math.random() * 5
                const sens = Math.random() < 0.5 ? -1 : 1
                const vitesse = 700 + Math.random() * 400
                const inclinaison = 0.45 + Math.random() * 0.3
                filantes.push({
                    x: Math.random() * largeur,
                    y: Math.random() * hauteur * 0.5,
                    vx: sens * Math.cos(inclinaison) * vitesse,
                    vy: Math.sin(inclinaison) * vitesse,
                    vie: 1,
                })
            }

            for (let i = filantes.length - 1; i >= 0; i--) {
                const f = filantes[i]
                f.x += f.vx * dt
                f.y += f.vy * dt
                f.vie -= dt / 0.9
                if (f.vie <= 0) {
                    filantes.splice(i, 1)
                    continue
                }
                const queueX = f.x - f.vx * 0.12
                const queueY = f.y - f.vy * 0.12
                const degrade = ctx.createLinearGradient(queueX, queueY, f.x, f.y)
                degrade.addColorStop(0, 'rgba(255, 255, 255, 0)')
                degrade.addColorStop(1, `rgba(255, 255, 255, ${f.vie})`)
                ctx.strokeStyle = degrade
                ctx.lineWidth = 2
                ctx.lineCap = 'round'
                ctx.beginPath()
                ctx.moveTo(queueX, queueY)
                ctx.lineTo(f.x, f.y)
                ctx.stroke()
            }
        }

        const redimensionner = () => {
            largeur = window.innerWidth
            hauteur = window.innerHeight
            canvas.width = largeur * ratio
            canvas.height = hauteur * ratio
            ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
            if (reduireMouvement) dessiner(0, 0)
        }

        const bougerSouris = (e: PointerEvent) => {
            sourisX = (e.clientX / largeur - 0.5) * 2
            sourisY = (e.clientY / hauteur - 0.5) * 2
        }

        // Si l'ordinateur peine (moins de ~40 images/s), on allège tout seul :
        // moitié moins d'étoiles, plus d'effets, et le CSS coupe ses animations (data-leger).
        const alleger = () => {
            modeLeger = true
            const gardees = etoiles.filter((_, i) => i % 2 === 0)
            etoiles.splice(0, etoiles.length, ...gardees)
            document.documentElement.dataset.leger = 'true'
        }

        let echantillons = 0
        let cumul = 0

        const boucle = (maintenant: number) => {
            const ecart = (maintenant - dernierTemps) / 1000
            dernierTemps = maintenant

            if (!modeLeger && echantillons < 150) {
                echantillons++
                if (echantillons > 30) cumul += ecart // les 30 premières images servent à chauffer
                if (echantillons === 150 && cumul / 120 > 0.026) alleger()
            }

            dessiner(maintenant / 1000, Math.min(ecart, 0.05))
            frame = requestAnimationFrame(boucle)
        }

        redimensionner()
        window.addEventListener('resize', redimensionner)
        window.addEventListener('pointermove', bougerSouris)
        if (!reduireMouvement) frame = requestAnimationFrame(boucle)

        return () => {
            cancelAnimationFrame(frame)
            window.removeEventListener('resize', redimensionner)
            window.removeEventListener('pointermove', bougerSouris)
            delete document.documentElement.dataset.leger
        }
    }, [])

    return (
        <canvas
            ref={canvasRef}
            aria-hidden="true"
            style={{
                position: 'fixed',
                inset: 0,
                width: '100%',
                height: '100%',
                zIndex: 0,
                pointerEvents: 'none',
            }}
        />
    )
}