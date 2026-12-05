const API_URL = import.meta.env.VITE_API_URL

export type Resultat = {
    output: string
    error: string | null
    // présent (et vrai) seulement en mode interactif, quand le programme attend une saisie (LIRE)
    awaiting_input?: boolean
}

// `inputs`      : les saisies déjà données par l'utilisateur, dans l'ordre (des TEXTES, jamais des nombres)
// `interactive` : mode terminal. Si une saisie manque, le serveur répond `awaiting_input: true`
//                 avec ce qui a déjà été affiché ; on redemande alors le même programme avec une saisie de plus.
export async function runCode(
    code: string,
    inputs: string[] = [],
    interactive = false,
): Promise<Resultat> {
    if (!API_URL) {
        throw new Error("Adresse du serveur introuvable : VITE_API_URL n'est pas définie (voir .env.example)")
    }

    let response: Response
    try {
        response = await fetch(`${API_URL}/run`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code, inputs, interactive }),
        })
    } catch {
        // fetch ne lève une exception que si le réseau échoue : c'est bien « serveur injoignable »
        throw new Error('Serveur injoignable !')
    }

    if (!response.ok) {
        throw new Error(`Erreur serveur (${response.status})`)
    }

    try {
        return (await response.json()) as Resultat
    } catch {
        throw new Error('Réponse du serveur illisible')
    }
}