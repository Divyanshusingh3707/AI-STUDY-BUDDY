
import { useState, useEffect } from 'react'
import './App.css'

function App() {

  // AI Tutor Chat History
  const [messages, setMessages] = useState(() => {
    try {
      const savedMessages = localStorage.getItem('studyBuddyMessages')

      return savedMessages
        ? JSON.parse(savedMessages)
        : [
            {
              role: 'assistant',
              text: 'Hello! 👋 I am your AI Study Buddy. Ask me anything about your studies!'
            }
          ]
    } catch {
      return [
        {
          role: 'assistant',
          text: 'Hello! 👋 I am your AI Study Buddy. Ask me anything about your studies!'
        }
      ]
    }
  })

  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)

  // Notes Summarizer States
  const [notes, setNotes] = useState('')
  const [summary, setSummary] = useState('')
  const [summaryLoading, setSummaryLoading] = useState(false)

  // MCQ Generator States
  const [quizTopic, setQuizTopic] = useState('')
  const [quizDifficulty, setQuizDifficulty] = useState('Medium')
  const [quizCount, setQuizCount] = useState('5')
  const [quizQuestions, setQuizQuestions] = useState([])
  const [quizAnswers, setQuizAnswers] = useState({})
  const [quizLoading, setQuizLoading] = useState(false)
  const [quizSubmitted, setQuizSubmitted] = useState(false)
  const [quizError, setQuizError] = useState('')

  // Study History States
  const [studyHistory, setStudyHistory] = useState(() => {
    try {
      const savedHistory = localStorage.getItem('studyBuddyHistory')
      return savedHistory ? JSON.parse(savedHistory) : []
    } catch {
      return []
    }
  })

  // Save Study Activity
  const saveStudyActivity = (type, title, details) => {
    const newActivity = {
      id: Date.now() + Math.random(),
      type,
      title,
      details,
      date: new Date().toISOString()
    }

    setStudyHistory(prev => [
      newActivity,
      ...prev
    ].slice(0, 10))
  }

  // Clear Study History
  const clearStudyHistory = () => {
    setStudyHistory([])
  }

  // Save History in Local Storage
  useEffect(() => {
    localStorage.setItem(
      'studyBuddyHistory',
      JSON.stringify(studyHistory)
    )
  }, [studyHistory])

  // Save Chat History
  useEffect(() => {
    localStorage.setItem(
      'studyBuddyMessages',
      JSON.stringify(messages)
    )
  }, [messages])

  // AI Tutor API
  const handleSend = async (e) => {
    e.preventDefault()

    if (!input.trim() || loading) return

    const userMessage = input.trim()

    setMessages(prev => [
      ...prev,
      { role: 'user', text: userMessage }
    ])

    setInput('')
    setLoading(true)

    try {
      const response = await fetch('http://localhost:5000/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message: userMessage
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Something went wrong.')
      }

      setMessages(prev => [
        ...prev,
        { role: 'assistant', text: data.reply }
      ])

      saveStudyActivity(
        'AI Tutor',
        'Asked AI Tutor',
        userMessage
      )

    } catch (error) {
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          text: `⚠️ ${error.message}`
        }
      ])
    } finally {
      setLoading(false)
    }
  }

  // Clear Chat
  const clearChat = () => {
    setMessages([
      {
        role: 'assistant',
        text: 'Hello! 👋 I am your AI Study Buddy. Ask me anything about your studies!'
      }
    ])
  }

  // Notes Summarizer API
  const handleSummarize = async (e) => {
    e.preventDefault()

    if (!notes.trim() || summaryLoading) return

    setSummary('')
    setSummaryLoading(true)

    try {
      const response = await fetch('http://localhost:5000/api/summarize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          notes: notes
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Unable to summarize notes.')
      }

      setSummary(data.summary)

      saveStudyActivity(
        'Notes Summarizer',
        'Generated Notes Summary',
        notes.substring(0, 100)
      )

    } catch (error) {
      setSummary(`⚠️ ${error.message}`)
    } finally {
      setSummaryLoading(false)
    }
  }

  // MCQ Generator API
  const handleGenerateQuiz = async (e) => {
    e.preventDefault()

    if (!quizTopic.trim() || quizLoading) return

    setQuizLoading(true)
    setQuizError('')
    setQuizQuestions([])
    setQuizAnswers({})
    setQuizSubmitted(false)

    try {
      const response = await fetch('http://localhost:5000/api/quiz', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          topic: quizTopic.trim(),
          difficulty: quizDifficulty,
          questionCount: Number(quizCount)
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Unable to generate quiz.')
      }

      if (!Array.isArray(data.questions) || data.questions.length === 0) {
        throw new Error('No questions were generated.')
      }

      setQuizQuestions(data.questions)

      saveStudyActivity(
        'MCQ Generator',
        'Generated MCQ Quiz',
        `${quizTopic.trim()} · ${data.questions.length} Questions · ${quizDifficulty}`
      )

    } catch (error) {
      setQuizError(error.message)
    } finally {
      setQuizLoading(false)
    }
  }

  // Select Quiz Answer
  const handleQuizAnswer = (questionIndex, optionIndex) => {
    if (quizSubmitted) return

    setQuizAnswers(prev => ({
      ...prev,
      [questionIndex]: optionIndex
    }))
  }

  // Submit Quiz
  const handleQuizSubmit = () => {
    if (Object.keys(quizAnswers).length !== quizQuestions.length) {
      return
    }

    setQuizSubmitted(true)
  }

  // Reset Quiz
  const handleQuizReset = () => {
    setQuizQuestions([])
    setQuizAnswers({})
    setQuizSubmitted(false)
    setQuizError('')
    setQuizTopic('')
    setQuizDifficulty('Medium')
    setQuizCount('5')
  }

  // Calculate Quiz Score
  const quizScore = quizQuestions.filter(
    (question, index) =>
      quizAnswers[index] === Number(question.answer)
  ).length

  // Get Study History Icon
  const getActivityIcon = (type) => {
    switch (type) {
      case 'AI Tutor':
        return '🤖'
      case 'Notes Summarizer':
        return '📝'
      case 'MCQ Generator':
        return '📚'
      default:
        return '📖'
    }
  }

  return (
    <div className="app">

      {/* Sidebar */}
      <aside className="sidebar">

        <h2 className="logo">
          Study<span>Buddy.</span>
        </h2>

        <p className="menu-title">MENU</p>

        <nav aria-label="Main navigation">
          <a className="active" href="#dashboard">🏠 Dashboard</a>
          <a href="#tutor">🤖 AI Tutor</a>
          <a href="#notes">📝 Notes Summarizer</a>
          <a href="#quiz">📚 MCQ Generator</a>
          <a href="#history">🕒 Study History</a>
        </nav>

        <div className="sidebar-bottom">
          <p>Learn smarter, not harder.</p>
          <span>AI Study Buddy v1.0</span>
        </div>

      </aside>

      {/* Main Content */}
      <main className="main-content" id="dashboard">

        {/* Header */}
        <header className="topbar">

          <div>
            <p className="greeting">
              YOUR PERSONAL AI LEARNING ASSISTANT
            </p>

            <h1>Welcome to Study Buddy 👋</h1>
          </div>

          <div className="profile" title="Divyanshu Singh" aria-label="User profile">
            DS
          </div>

        </header>

        {/* Hero Section */}
        <section className="hero">

          <div>
            <p className="hero-tag">
              ✨ YOUR AI STUDY PARTNER
            </p>

            <h2>
              Learn anything.<br />
              Understand everything.
            </h2>

            <p>
              Make your learning easier with the power of AI.
            </p>

            <button
              type="button"
              onClick={() => {
                document.getElementById('tutor')?.scrollIntoView({
                  behavior: 'smooth'
                })
              }}
            >
              Start Learning →
            </button>
          </div>

          <div className="hero-icon">🎓</div>

        </section>

        {/* AI Tutor */}
        <section className="section tutor-section" id="tutor">

          <h2>🤖 AI Study Tutor</h2>

          <p className="section-subtitle">
            Ask questions and get explanations from Gemini AI.
          </p>

          <div className="chat-container">

            <div className="chat-header">
              <h3>Conversation</h3>

              <button
                type="button"
                onClick={clearChat}
                disabled={loading}
              >
                Clear Chat
              </button>
            </div>

            <div className="chat-messages" aria-live="polite">

              {messages.map((message, index) => (
                <div
                  key={index}
                  className={`chat-message ${message.role}`}
                >

                  <div className="message-avatar">
                    {message.role === 'user' ? 'DS' : '🤖'}
                  </div>

                  <div className="message-content">

                    <strong>
                      {message.role === 'user' ? 'You' : 'AI Tutor'}
                    </strong>

                    <p>{message.text}</p>

                  </div>

                </div>
              ))}

              {loading && (
                <div className="chat-message assistant">
                  <div className="message-avatar">🤖</div>

                  <div className="message-content">
                    <strong>AI Tutor</strong>
                    <p className="typing">Thinking... ✨</p>
                  </div>
                </div>
              )}

            </div>

            <form
              className="chat-input-area"
              onSubmit={handleSend}
            >

              <input
                type="text"
                aria-label="Ask AI Tutor a question"
                placeholder="Ask your study question..."
                value={input}
                onChange={e => setInput(e.target.value)}
                disabled={loading}
              />

              <button
                type="submit"
                disabled={loading || !input.trim()}
              >
                {loading ? 'Sending...' : 'Send ➤'}
              </button>

            </form>

          </div>

        </section>

        {/* Notes Summarizer */}
        <section className="section notes-section" id="notes">

          <h2>📝 Notes Summarizer</h2>

          <p className="section-subtitle">
            Paste your lengthy study notes and convert them into simple summaries.
          </p>

          <form
            className="notes-container"
            onSubmit={handleSummarize}
          >

            <label htmlFor="study-notes">
              Enter Your Study Notes
            </label>

            <textarea
              id="study-notes"
              placeholder="Paste your study notes here..."
              value={notes}
              onChange={e => setNotes(e.target.value)}
              rows="10"
            />

            <button
              type="submit"
              disabled={summaryLoading || !notes.trim()}
            >
              {summaryLoading
                ? 'Generating Summary...'
                : '✨ Generate Summary'}
            </button>

          </form>

          {summary && (
            <div className="summary-result">

              <h3>📚 Your Generated Summary</h3>

              <div className="summary-content">
                {summary}
              </div>

              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(summary)
                }}
              >
                📋 Copy Summary
              </button>

            </div>
          )}

        </section>

        {/* MCQ Generator */}
        <section className="section quiz-section" id="quiz">

          <h2>📚 AI MCQ Generator</h2>

          <p className="section-subtitle">
            Generate practice questions and test your knowledge.
          </p>

          <form
            className="quiz-form"
            onSubmit={handleGenerateQuiz}
          >

            <label htmlFor="quiz-topic">
              Enter Your Topic
            </label>

            <input
              id="quiz-topic"
              type="text"
              placeholder="Example: Data Structures, DBMS, Java..."
              value={quizTopic}
              onChange={e => setQuizTopic(e.target.value)}
              required
            />

            <label htmlFor="quiz-difficulty">
              Select Difficulty
            </label>

            <select
              id="quiz-difficulty"
              value={quizDifficulty}
              onChange={e => setQuizDifficulty(e.target.value)}
            >
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>

            <label htmlFor="quiz-count">
              Number of Questions
            </label>

            <select
              id="quiz-count"
              value={quizCount}
              onChange={e => setQuizCount(e.target.value)}
            >
              <option value="5">5 Questions</option>
              <option value="10">10 Questions</option>
            </select>

            <button type="submit" disabled={quizLoading}>
              {quizLoading
                ? 'Generating Quiz...'
                : '✨ Generate Quiz'}
            </button>

          </form>

          {quizError && (
            <p className="quiz-error" role="alert">
              ⚠️ {quizError}
            </p>
          )}

          {quizQuestions.length > 0 && (

            <div className="quiz-questions">

              <div className="quiz-heading">
                <h3>{quizTopic} - Practice Quiz</h3>
                <span>{quizQuestions.length} Questions</span>
              </div>

              {quizQuestions.map((question, index) => (

                <div className="quiz-question" key={index}>

                  <h3>
                    Q{index + 1}. {question.question}
                  </h3>

                  <div className="quiz-options">

                    {question.options.map((option, optionIndex) => (

                      <label
                        key={optionIndex}
                        className={`quiz-option ${
                          quizAnswers[index] === optionIndex
                            ? 'selected'
                            : ''
                        }`}
                      >

                        <input
                          type="radio"
                          name={`question-${index}`}
                          checked={quizAnswers[index] === optionIndex}
                          disabled={quizSubmitted}
                          onChange={() =>
                            handleQuizAnswer(index, optionIndex)
                          }
                        />

                        {String.fromCharCode(65 + optionIndex)}. {option}

                      </label>

                    ))}

                  </div>

                  {quizSubmitted && (

                    <p className={
                      quizAnswers[index] === Number(question.answer)
                        ? 'correct-answer'
                        : 'wrong-answer'
                    }>

                      {quizAnswers[index] === Number(question.answer)
                        ? '✓ Correct Answer'
                        : `✗ Correct answer: ${question.options[Number(question.answer)]}`}

                    </p>

                  )}

                </div>

              ))}

              {!quizSubmitted ? (

                <button
                  className="quiz-submit"
                  type="button"
                  onClick={handleQuizSubmit}
                  disabled={
                    Object.keys(quizAnswers).length !== quizQuestions.length
                  }
                >
                  Submit Quiz
                </button>

              ) : (

                <div className="quiz-result">

                  <h2>
                    Your Score: {quizScore}/{quizQuestions.length}
                  </h2>

                  <p>
                    You answered {quizScore} questions correctly.
                  </p>

                  <button
                    type="button"
                    onClick={handleQuizReset}
                  >
                    Try Another Quiz
                  </button>

                </div>

              )}

            </div>

          )}

        </section>

        {/* Features */}
        <section className="section">

          <h2>What would you like to do today?</h2>

          <p className="section-subtitle">
            Choose a tool and start learning.
          </p>

          <div className="feature-grid">

            <div className="feature-card">
              <div className="feature-icon">🤖</div>
              <h3>AI Tutor</h3>
              <p>Ask questions and understand difficult topics easily.</p>
              <a href="#tutor">Explore Tutor →</a>
            </div>

            <div className="feature-card">
              <div className="feature-icon">📝</div>
              <h3>Notes Summarizer</h3>
              <p>Convert lengthy study notes into simple summaries.</p>
              <a href="#notes">Summarize Notes →</a>
            </div>

            <div className="feature-card">
              <div className="feature-icon">📚</div>
              <h3>MCQ Generator</h3>
              <p>Generate practice questions to test your knowledge.</p>
              <a href="#quiz">Generate MCQs →</a>
            </div>

          </div>

        </section>

        {/* Study History */}
        <section className="section activity" id="history">

          <div className="history-header">
            <div>
              <h2>🕒 Your Learning Journey</h2>

              <p className="section-subtitle">
                Track your recent learning activities in one place.
              </p>
            </div>

            {studyHistory.length > 0 && (
              <button
                type="button"
                onClick={clearStudyHistory}
              >
                🗑️ Clear History
              </button>
            )}
          </div>

          {studyHistory.length === 0 ? (

            <div className="activity-box">
              <span>🚀</span>

              <div>
                <h3>Your journey starts here!</h3>
                <p>
                  Start using AI Tutor, Notes Summarizer or MCQ Generator
                  to see your activities here.
                </p>
              </div>
            </div>

          ) : (

            <div className="history-list">

              {studyHistory.map(activity => (

                <div className="history-item" key={activity.id}>

                  <div className="history-icon">
                    {getActivityIcon(activity.type)}
                  </div>

                  <div className="history-details">

                    <h3>{activity.title}</h3>

                    <p>{activity.details}</p>

                    <span>
                      {activity.date && !Number.isNaN(Date.parse(activity.date))
                        ? new Date(activity.date).toLocaleString()
                        : 'Date unavailable'}
                    </span>

                  </div>

                  <span className="history-type">
                    {activity.type}
                  </span>

                </div>

              ))}

            </div>

          )}

        </section>

      </main>

    </div>
  )
}

export default App

