import { useEffect, useState, useRef } from 'react'
import { startLocalSpeech, type VocalMetrics } from '../utils/localSpeech'
import { Mic, MicOff, Send } from 'lucide-react'
import { AudienceLevel, Mode } from '../types'

interface Props {
  onSendMessage: (msg: string, vocal?: VocalMetrics) => void
  audienceLevel: AudienceLevel
  mode: Mode
}

export default function MessageInput({
  onSendMessage,
}: Props) {
  const [text, setText] = useState('')
  const [recordingError, setRecordingError] = useState('')
  const [isRecording, setIsRecording] = useState(false)
  const [isTranscribing, setIsTranscribing] = useState(false)
  const [status, setStatus] = useState('')
  const [language, setLanguage] = useState('en-US')
  const [metrics, setMetrics] = useState<VocalMetrics | null>(null)
  const session = useRef<AbortController>()
  const stop = useRef<() => void>()
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  useEffect(() => () => session.current?.abort(), [])

  const handleSend = () => {
    if (!text.trim() || isRecording || isTranscribing) return
    onSendMessage(text, metrics ?? undefined)
    setText('')
    setMetrics(null)
  }

  const toggleRecording = async () => {
    setRecordingError('')
    if (isRecording) {
      setIsRecording(false)
      setStatus('Finishing local transcription...')
      setIsTranscribing(true)
      stop.current?.()
    } else {
      const controller = new AbortController()
      session.current = controller
      setStatus('Starting on-device recognition...')
      setIsTranscribing(true)
      let complete = false
      try {
        const speech = await startLocalSpeech(controller.signal, language, setText, (transcript, vocal, error) => {
          complete = true
          if (controller.signal.aborted) return
          if (transcript) setText(transcript)
          setMetrics(vocal)
          setIsRecording(false)
          setIsTranscribing(false)
          setRecordingError(error ?? '')
          textareaRef.current?.focus()
        }, setStatus)
        if (speech && !complete && !controller.signal.aborted) {
          stop.current = speech.stop
          setMetrics(null)
          setText('')
          setIsRecording(true)
        }
      } catch (error) {
        if (!controller.signal.aborted) setRecordingError(error instanceof Error ? error.message : 'Could not start on-device recognition.')
      } finally {
        if (!controller.signal.aborted) setIsTranscribing(false)
      }
    }
  }

  return (
    <div className="p-4 border-t bg-white dark:bg-gray-900">
      {recordingError && <p role="alert" className="mb-2 text-sm text-red-700">{recordingError}</p>}
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-gray-500">
        <label>Speech language{' '}
          <select value={language} disabled={isRecording || isTranscribing} onChange={event => setLanguage(event.target.value)}>
            <option value="en-US">English (US)</option>
            <option value="en-GB">English (UK)</option>
            <option value="ar-SA">Arabic</option>
          </select>
        </label>
        <span>Audio stays on this device. Sending shares text and delivery scores.</span>
        {metrics && <span>{metrics.wordsPerMinute ?? 'N/A'} WPM · {metrics.pauseCount} pauses</span>}
      </div>
      <div className="flex items-end space-x-2">
        <div className="flex-grow relative">
          <textarea
            ref={textareaRef}
            className="w-full p-3 border border-gray-300 dark:border-gray-700 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-purple-400 dark:bg-gray-800 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 transition-all disabled:opacity-70"
            placeholder={isTranscribing ? "Transcribing your voice..." : "Teach something to your audience…"}
            rows={1}
            value={text}
            disabled={isTranscribing || isRecording}
            onChange={e => setText(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                handleSend()
              }
            }}
            style={{ minHeight: 44, maxHeight: 200 }}
            onInput={e => {
              const t = e.currentTarget
              t.style.height = 'auto'
              t.style.height = Math.min(t.scrollHeight, 200) + 'px'
            }}
          />

        </div>

        <button
          onClick={toggleRecording}
          disabled={isTranscribing} // 👈 Disable mic while transcribing
          className={`p-3 rounded-xl transition-all shadow-md ${
            isRecording
              ? 'bg-red-500 hover:bg-red-600 text-white'
              : 'bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200'
          } ${isTranscribing ? 'opacity-50 cursor-not-allowed' : ''}`}
          title={isRecording ? 'Stop recording' : 'Start recording'}
        >
          {isRecording ? <MicOff size={20} /> : <Mic size={20} />}
        </button>

        <button
          onClick={handleSend}
          disabled={!text.trim() || isTranscribing || isRecording}
          className="p-3 rounded-xl bg-purple-500 hover:bg-purple-600 text-white transition-all shadow-md disabled:opacity-50"
        >
          <Send size={20} />
        </button>
      </div>

      <div className="text-xs text-gray-500 dark:text-gray-400 mt-2 text-right">
        {isTranscribing
          ? status
          : isRecording
          ? '🎙 Recording…'
          : '↵ Press Enter to send'}
      </div>
    </div>
  )
}
