"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Bot, User, Send, Loader2, Wrench } from "lucide-react";

type Message = {
  role: "user" | "assistant";
  content: string;
  toolsUsed?: string[];
};

const SUGGESTIONS = [
  "How many participants are enrolled?",
  "What issues were found in the last payroll run?",
  "What is the employer match formula?",
  "Show me recent audit activity.",
];

export default function AssistantPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    fetch("/api/assistant/chat").then((r) => r.json()).then((json) => {
      if (json.success && json.data?.length) {
        setMessages(json.data.map((m: { role: string; content: string; tools_used: string[] | null }) => ({
          role: m.role as "user" | "assistant",
          content: m.content,
          toolsUsed: m.tools_used ?? undefined,
        })));
      }
    });
  }, []);

  const send = useCallback(async (text: string) => {
    if (!text.trim() || loading) return;
    const userMsg: Message = { role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    const res = await fetch("/api/assistant/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text, history }),
    });
    const json = await res.json();
    setLoading(false);

    if (json.success) {
      setMessages((prev) => [...prev, { role: "assistant", content: json.reply, toolsUsed: json.toolsUsed }]);
    } else {
      setMessages((prev) => [...prev, { role: "assistant", content: `Sorry, something went wrong: ${json.error}` }]);
    }
  }, [loading, messages]);

  return (
    <div className="max-w-3xl mx-auto flex flex-col h-[calc(100vh-8rem)] space-y-4">
      <div>
        <h1 className="text-2xl font-bold heading-gradient-text">AI Assistant</h1>
        <p className="text-muted-foreground mt-1">Ask questions about the onboarding — answered with live data.</p>
      </div>

      <Card className="module-card flex-1 flex flex-col overflow-hidden">
        <CardContent className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center gap-4 py-8">
              <div className="rounded-full bg-primary/10 p-4">
                <Bot className="h-8 w-8 text-primary" />
              </div>
              <p className="text-sm text-muted-foreground text-center max-w-sm">
                Ask me anything about the Acme Robotics onboarding. I can look up plan details, participants, payroll runs, and issues.
              </p>
              <div className="flex flex-wrap gap-2 justify-center">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="text-xs px-3 py-1.5 rounded-full border border-primary/30 text-primary hover:bg-primary/10 transition-colors"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, i) => (
              <div key={i} className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                {msg.role === "assistant" && (
                  <div className="rounded-full bg-primary/10 p-1.5 shrink-0 self-start mt-0.5">
                    <Bot className="h-3.5 w-3.5 text-primary" />
                  </div>
                )}
                <div className={`max-w-[80%] space-y-1 ${msg.role === "user" ? "items-end" : "items-start"} flex flex-col`}>
                  <div className={`rounded-2xl px-4 py-2.5 text-sm ${msg.role === "user" ? "bg-primary text-primary-foreground rounded-br-sm" : "bg-muted rounded-bl-sm"}`}>
                    {msg.content}
                  </div>
                  {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                    <div className="flex items-center gap-1 flex-wrap">
                      <Wrench className="h-2.5 w-2.5 text-muted-foreground" />
                      {msg.toolsUsed.map((t) => (
                        <span key={t} className="text-xs text-muted-foreground bg-muted/50 px-1.5 py-0.5 rounded">{t}</span>
                      ))}
                    </div>
                  )}
                </div>
                {msg.role === "user" && (
                  <div className="rounded-full bg-muted p-1.5 shrink-0 self-start mt-0.5">
                    <User className="h-3.5 w-3.5 text-muted-foreground" />
                  </div>
                )}
              </div>
            ))
          )}
          {loading && (
            <div className="flex gap-3">
              <div className="rounded-full bg-primary/10 p-1.5 shrink-0 self-start mt-0.5">
                <Bot className="h-3.5 w-3.5 text-primary" />
              </div>
              <div className="bg-muted rounded-2xl rounded-bl-sm px-4 py-2.5">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </CardContent>
        <div className="border-t p-4">
          <form
            onSubmit={(e) => { e.preventDefault(); send(input); }}
            className="flex gap-2"
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about participants, plan details, payroll issues…"
              className="flex-1"
              disabled={loading}
            />
            <Button type="submit" disabled={!input.trim() || loading} size="icon">
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </Card>
    </div>
  );
}
