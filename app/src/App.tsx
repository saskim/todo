import type { FormEvent } from 'react'
import { useEffect, useMemo, useState } from 'react'
import type { User } from 'firebase/auth'
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth'
import type { Timestamp } from 'firebase/firestore'
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore'
import {
  allowedGoogleDomain,
  auth,
  db,
  googleProvider,
} from './firebase'
import './App.css'

type Todo = {
  id: string
  text: string
  completed: boolean
  createdAt?: Timestamp | null
}

const holidayCopy = [
  'Sjekklisten for Lone må skinne før julegløggen!',
  'Gaver, gløgg og gode vaner – få alt inn på lista.',
  'Ett steg nærmere julefri for hver avkrysning.',
]

const heroHints = [
  'Ingen duplikater. Ever.',
  'Designet for mobilen i hånda.',
  'Deler listen sømløst mellom brukere.',
]

const todoIdFromText = (value: string) => {
  const normalized = value.trim().toLowerCase()
  const bytes = new TextEncoder().encode(normalized)
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

const formatDate = (date?: Timestamp | null) => {
  if (!date) return 'Lagt til nå nettopp'
  try {
    return new Intl.DateTimeFormat('nb-NO', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date.toDate())
  } catch {
    return 'Tid ukjent'
  }
}

function App() {
  const [user, setUser] = useState<User | null>(null)
  const [todos, setTodos] = useState<Todo[]>([])
  const [newTodo, setNewTodo] = useState('')
  const [loadingTodos, setLoadingTodos] = useState(false)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const festiveMessage = useMemo(
    () => holidayCopy[Math.floor(Math.random() * holidayCopy.length)],
    [],
  )
  const usp = useMemo(
    () => heroHints[Math.floor(Math.random() * heroHints.length)],
    [],
  )

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser && allowedGoogleDomain) {
        const email = firebaseUser.email ?? ''
        if (!email.endsWith(`@${allowedGoogleDomain}`)) {
          setError(
            `Denne appen er kun for ${allowedGoogleDomain}-kontoer. Du er logget ut.`,
          )
          await signOut(auth)
          setUser(null)
          return
        }
      }

      setUser(firebaseUser)
      setError(null)
    })

    return () => unsubscribe()
  }, [])

  useEffect(() => {
    if (!user) {
      setTodos([])
      setLoadingTodos(false)
      return
    }

    setLoadingTodos(true)
    const todosRef = collection(db, 'users', user.uid, 'todos')

    const unsubscribe = onSnapshot(
      todosRef,
      (snapshot) => {
        const items: Todo[] = snapshot.docs.map((docSnapshot) => ({
          id: docSnapshot.id,
          ...(docSnapshot.data() as Omit<Todo, 'id'>),
        }))

        items.sort((a, b) => {
          const first = a.createdAt?.toMillis() ?? 0
          const second = b.createdAt?.toMillis() ?? 0
          return second - first
        })

        setTodos(items)
        setLoadingTodos(false)
      },
      () => setLoadingTodos(false),
    )

    return () => unsubscribe()
  }, [user])

  const progress = useMemo(() => {
    if (!todos.length) return 0
    const completed = todos.filter((todo) => todo.completed).length
    return Math.round((completed / todos.length) * 100)
  }, [todos])

  const handleLogin = async () => {
    setError(null)
    try {
      if (window.innerWidth < 640) {
        await signInWithRedirect(auth, googleProvider)
      } else {
        await signInWithPopup(auth, googleProvider)
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Det oppstod et problem med innloggingen.',
      )
    }
  }

  const handleLogout = async () => {
    await signOut(auth)
    setTodos([])
  }

  const handleAddTodo = async (event: FormEvent) => {
    event.preventDefault()
    if (!user) {
      setError('Du må være innlogget for å legge til oppgaver.')
      return
    }

    const cleanText = newTodo.trim()
    if (!cleanText) {
      setError('Gi oppgaven et navn først.')
      return
    }

    setSaving(true)
    setError(null)

    try {
      const docId = todoIdFromText(cleanText)
      const todoRef = doc(collection(db, 'users', user.uid, 'todos'), docId)
      await runTransaction(db, async (transaction) => {
        const existing = await transaction.get(todoRef)
        if (existing.exists()) {
          throw new Error('duplicate')
        }

        transaction.set(todoRef, {
          text: cleanText,
          completed: false,
          createdAt: serverTimestamp(),
        })
      })

      setNewTodo('')
      setFeedback('Oppgave lagt til ✨')
      setTimeout(() => setFeedback(null), 2500)
    } catch (err) {
      if (err instanceof Error && err.message === 'duplicate') {
        setError('Ingen duplikater – denne står allerede på listen.')
      } else {
        setError('Klarte ikke å lagre oppgaven. Prøv igjen.')
      }
    } finally {
      setSaving(false)
    }
  }

  const toggleTodo = async (todo: Todo) => {
    if (!user) return
    const todoRef = doc(collection(db, 'users', user.uid, 'todos'), todo.id)
    await updateDoc(todoRef, { completed: !todo.completed })
  }

  const removeTodo = async (todo: Todo) => {
    if (!user) return
    const todoRef = doc(collection(db, 'users', user.uid, 'todos'), todo.id)
    await deleteDoc(todoRef)
  }

  return (
    <div className="page">
      <div className="backdrop" aria-hidden="true" />

      <header className="hero">
        <p className="eyebrow">Itema · OIDC + Google</p>
        <h1>
          Lone sin todo-lista
          <span>før juleferien</span>
        </h1>
        <p className="lead">{festiveMessage}</p>
        <p className="subtle">{usp}</p>

        <div className="auth-card">
          {user ? (
            <>
              <div className="user-meta">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName ?? 'Innlogget bruker'}
                  />
                ) : (
                  <span className="avatar-fallback">
                    {(user.displayName ?? 'L').charAt(0)}
                  </span>
                )}
                <div>
                  <strong>{user.displayName ?? 'Innlogget'}</strong>
                  <small>{user.email}</small>
                </div>
              </div>
              <button className="ghost" onClick={handleLogout}>
                Logg ut
              </button>
            </>
          ) : (
            <>
              <p>Logg inn med Google (OIDC) for å synkronisere listen.</p>
              <button className="primary" onClick={handleLogin}>
                Logg inn med Google
              </button>
            </>
          )}
        </div>
      </header>

      <main className="content">
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>Mine oppgaver</h2>
              <p>Ingen duplikater, kun klare prioriteringer.</p>
            </div>
            <div className="stats">
              <div>
                <span>Totalt</span>
                <strong>{todos.length}</strong>
              </div>
              <div>
                <span>Ferdig</span>
                <strong>
                  {todos.filter((todo) => todo.completed).length}
                </strong>
              </div>
              <div>
                <span>Fremdrift</span>
                <strong>{progress}%</strong>
              </div>
            </div>
          </div>

          {user ? (
            <>
              <form className="todo-form" onSubmit={handleAddTodo}>
                <label htmlFor="todo-input">
                  Hva må gjøres før julefri?
                </label>
                <div className="input-group">
                  <input
                    id="todo-input"
                    type="text"
                    placeholder="Ex: Kjøpe gave til Lone"
                    value={newTodo}
                    onChange={(event) => setNewTodo(event.target.value)}
                    disabled={saving}
                  />
                  <button
                    type="submit"
                    className="primary"
                    disabled={saving}
                  >
                    {saving ? 'Lagrer...' : 'Legg til'}
                  </button>
                </div>
              </form>

              <div
                className="progress"
                role="progressbar"
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div style={{ width: `${progress}%` }} />
              </div>

              {loadingTodos ? (
                <p className="empty">Laster oppgavene dine...</p>
              ) : todos.length ? (
                <ul className="todo-list">
                  {todos.map((todo) => (
                    <li key={todo.id} className={todo.completed ? 'done' : ''}>
                      <button
                        className="checkbox"
                        type="button"
                        aria-pressed={todo.completed}
                        onClick={() => toggleTodo(todo)}
                      >
                        {todo.completed ? '✓' : ''}
                      </button>
                      <div className="todo-copy">
                        <p>{todo.text}</p>
                        <small>{formatDate(todo.createdAt)}</small>
                      </div>
                      <button
                        className="ghost"
                        type="button"
                        onClick={() => removeTodo(todo)}
                      >
                        Fjern
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="empty">
                  Ingen oppgaver enda. Lone elsker lister – gi henne noe å
                  krysse av.
                </p>
              )}
            </>
          ) : (
            <p className="empty">
              Logg inn for å skrive og dele listen mellom brukere.
            </p>
          )}

          {feedback && <p className="feedback success">{feedback}</p>}
          {error && <p className="feedback error">{error}</p>}
        </section>
      </main>
    </div>
  )
}

export default App
