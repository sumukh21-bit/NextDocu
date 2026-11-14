import { useState, useRef, useEffect } from 'react'

import './App.css'

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

async function parseError(res) {
  try {
    const data = await res.json();
    return data.detail || res.statusText;
  } catch {
    return res.statusText;
  }
}

export default function App() {
  const [file, setFile] = useState(null);
  const [uploaded, setUploaded] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [docName, setDocName] = useState("");
  const [chunks, setChunks] = useState(0);
  const [error, setError] = useState("");

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, thinking]);

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setError("");
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch(`${API}/upload`, { method: "POST", body: formData });
      if (!res.ok) throw new Error(await parseError(res));
      const data = await res.json();
      setUploaded(true);
      setDocName(file.name);
      setChunks(data.chunks);
      setMessages([]);
    } catch (err) {
      setError("Upload failed: " + err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSend = async () => {
    const question = input.trim();
    if (!question || thinking || !uploaded) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", text: question }]);
    setThinking(true);

    try {
      const res = await fetch(`${API}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      if (!res.ok) throw new Error(await parseError(res));
      const data = await res.json();
      setMessages((m) => [
        ...m,
        { role: "assistant", text: data.answer, sources: data.sources },
      ]);
    } catch (err) {
      setMessages((m) => [
        ...m,
        { role: "assistant", text: "Something went wrong: " + err.message, isError: true },
      ]);
    } finally {
      setThinking(false);
    }
  };

  return (
    <div className="h-screen bg-gray-950 text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center gap-3">
        <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center font-bold text-sm">
          N
        </div>
        <span className="text-3xl text-green-300 font-semibold">NextDocu</span>
      </header>

      <div className="flex flex-1 min-h-0">
        <aside className="w-72 border-r border-gray-800 p-5 flex flex-col gap-4">
          <p className="text-xs text-gray-500 uppercase tracking-widest">
            Upload Document
          </p>

          <label className="cursor-pointer">
            <div
              className={`border-2 border-dashed rounded-xl p-6 text-center transition-all ${
                file ? "border-blue-500 bg-blue-500/10" : "border-gray-700 hover:border-gray-500"
              }`}
            >
              <p className="text-sm text-gray-400 break-words">
                {file ? file.name : "Click to select PDF"}
              </p>
            </div>
            <input
              type="file"
              accept=".pdf"
              className="hidden"
              onChange={(e) => {
                setFile(e.target.files[0] || null);
                setUploaded(false);
                setError("");
              }}
            />
          </label>

          <button
            onClick={handleUpload}
            disabled={!file || uploading}
            className="w-full bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 disabled:cursor-not-allowed text-white rounded-lg py-2.5 text-sm font-medium transition-all"
          >
            {uploading ? "Indexing..." : "Upload"}
          </button>

          {error && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3">
              <p className="text-xs text-red-400">{error}</p>
            </div>
          )}

          {uploaded && (
            <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-3">
              <p className="text-xs text-green-400 font-medium">✅ Document Ready</p>
              <p className="text-xs text-gray-500 mt-1 break-words">{docName}</p>
              <p className="text-xs text-gray-600 mt-1">{chunks} chunks indexed</p>
            </div>
          )}
        </aside>

        <main className="flex-1 flex flex-col min-w-0">
          <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-4">
            {messages.length === 0 && !thinking ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-4">
                <h1 className="text-white text-3xl font-semibold">Hello! How can I help?</h1>
                <p className="text-gray-500 text-sm">
                  {uploaded
                    ? "Ask a question about your document below"
                    : "Upload a PDF on the left to get started"}
                </p>
              </div>
            ) : (
              messages.map((m, i) => (
                <div
                  key={i}
                  className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-2xl rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap ${
                      m.role === "user"
                        ? "bg-blue-600 text-white"
                        : m.isError
                        ? "bg-red-500/10 border border-red-500/30 text-red-300"
                        : "bg-gray-800 text-gray-100"
                    }`}
                  >
                    {m.text}
                    {m.sources?.length > 0 && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span className="text-xs text-gray-500">Sources:</span>
                        {m.sources.map((p) => (
                          <span
                            key={p}
                            className="text-xs bg-gray-700 text-green-300 rounded-full px-2 py-0.5"
                          >
                            p. {p}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
            {thinking && (
              <div className="flex justify-start">
                <div className="bg-gray-800 text-gray-400 rounded-2xl px-4 py-3 text-sm animate-pulse">
                  Thinking...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <div className="border-t border-gray-800 p-4 flex gap-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSend()}
              disabled={!uploaded}
              placeholder={
                uploaded ? "Ask anything about your document..." : "Upload a PDF first"
              }
              className="flex-1 bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 disabled:opacity-50 transition-all"
            />
            <button
              onClick={handleSend}
              disabled={!uploaded || thinking || !input.trim()}
              className="bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 disabled:cursor-not-allowed text-white rounded-xl px-4 py-3 text-sm font-medium transition-all"
            >
              Send
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
