import Editor from './components/Editor'
import Starfield from './components/Starfield'
import './cosmos.css'

function App() {
  return (
    <>
      <Starfield />
      <main className="cosmos-page">
      <h1 className="cosmos-titre">Algo<span className="cosmos-balise">{'</>'}</span>Code</h1>
      <p className="cosmos-sous-titre">Écris. Exécute. Explore.</p>
      <Editor />
      </main>
    </>
  )
}

export default App