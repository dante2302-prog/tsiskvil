import { useState, useRef, useEffect, useCallback } from "react";
import { Send, X, Loader2, User, Minimize2, Volume2, VolumeX, Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import ninaAvatar from "@/assets/nina-avatar.png";
import { motion, AnimatePresence } from "framer-motion";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const NinaChatWidget = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "გამარჯობა! 👋 მე ვარ ნინა. რით შემიძლია დაგეხმაროთ?"
    }
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem("nina_voice") === "on";
  });
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const stopSpeaking = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute("src");
      audioRef.current.load();
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setSpeakingIndex(null);
  }, []);

  useEffect(() => () => stopSpeaking(), [stopSpeaking]);

  // Strip markdown and emoji so the spoken text sounds natural
  const cleanForSpeech = (raw: string) =>
    raw
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/`([^`]*)`/g, "$1")
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/[*_#>~|]/g, " ")
      .replace(/[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\u{FE0F}]/gu, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 3000);

  const speak = useCallback(async (text: string, index: number) => {
    const cleaned = cleanForSpeech(text);
    if (!cleaned) return;

    stopSpeaking();
    setSpeakingIndex(index);

    try {
      const { data, error } = await supabase.functions.invoke("nina-tts", {
        body: { text: cleaned },
      });
      if (error) throw error;
      if (!data?.audioContent) throw new Error("no audio");

      const binary = window.atob(data.audioContent);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }

      // Blob URLs are supported reliably by mobile WebViews; large base64 data URLs are not.
      const audioBlob = new Blob([bytes], { type: data.mimeType || "audio/wav" });
      const audioUrl = URL.createObjectURL(audioBlob);
      audioUrlRef.current = audioUrl;
      const audio = new Audio(audioUrl);
      audio.preload = "auto";
      audioRef.current = audio;
      audio.onended = () => stopSpeaking();
      audio.onerror = () => stopSpeaking();
      audio.load();
      await audio.play();
    } catch (err) {
      console.error("Nina TTS error:", err);
      setSpeakingIndex(null);
      toast({
        title: "ხმა მიუწვდომელია",
        description: "ნინას ხმის დაკვრა ვერ მოხერხდა. ტექსტი ხელმისაწვდომია.",
        variant: "destructive",
      });
    }
  }, [stopSpeaking, toast]);

  // Auto-speak the newest assistant message when voice is on
  const lastSpokenRef = useRef<number>(-1);
  useEffect(() => {
    if (!voiceEnabled || !isOpen) return;
    const lastIndex = messages.length - 1;
    if (lastIndex <= 0) return;
    if (messages[lastIndex].role !== "assistant") return;
    if (lastSpokenRef.current === lastIndex) return;
    lastSpokenRef.current = lastIndex;
    void speak(messages[lastIndex].content, lastIndex);
  }, [messages, voiceEnabled, isOpen, speak]);

  const toggleVoice = () => {
    setVoiceEnabled((prev) => {
      const next = !prev;
      window.localStorage.setItem("nina_voice", next ? "on" : "off");
      if (!next) stopSpeaking();
      else lastSpokenRef.current = messages.length - 1;
      return next;
    });
  };


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput("");
    
    setMessages(prev => [...prev, { role: "user", content: userMessage }]);
    setIsLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke('ai-assistant', {
        body: { question: userMessage, conversationHistory: messages }
      });

      if (error) throw error;

      const assistantResponse = data.response;
      
      setMessages(prev => [...prev, { 
        role: "assistant", 
        content: assistantResponse 
      }]);
    } catch (error) {
      console.error('Error:', error);
      toast({
        title: "შეცდომა",
        description: "პასუხის მიღება ვერ მოხერხდა",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Floating Button */}
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsOpen(true)}
            className="fixed bottom-6 right-6 z-50 group"
          >
            <div className="relative">
              <Avatar className="h-14 w-14 ring-4 ring-primary/20 shadow-lg cursor-pointer transition-all duration-300 group-hover:ring-primary/40">
                <AvatarImage src={ninaAvatar} alt="ნინა" />
                <AvatarFallback className="bg-primary text-primary-foreground">ნი</AvatarFallback>
              </Avatar>
              {/* Pulse animation */}
              <span className="absolute -top-1 -right-1 flex h-4 w-4">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                <span className="relative inline-flex rounded-full h-4 w-4 bg-primary"></span>
              </span>
            </div>
            {/* Tooltip */}
            <div className="absolute bottom-full right-0 mb-2 px-3 py-1.5 bg-foreground text-background text-sm rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-lg">
              მეკითხე რამე! 💬
            </div>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Chat Popup */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-6 right-6 z-50 w-[380px] max-w-[calc(100vw-3rem)] h-[500px] max-h-[calc(100vh-6rem)] bg-background border rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-primary/10 to-accent/10">
              <div className="flex items-center gap-3">
                <Avatar className="h-10 w-10">
                  <AvatarImage src={ninaAvatar} alt="ნინა" />
                  <AvatarFallback className="bg-primary/10 text-primary">ნი</AvatarFallback>
                </Avatar>
                <div>
                  <h3 className="font-semibold text-foreground">ნინა</h3>
                  <p className="text-xs text-muted-foreground">AI ასისტენტი</p>
                </div>
              </div>
              <div className="flex gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={toggleVoice}
                  aria-pressed={voiceEnabled}
                  aria-label={voiceEnabled ? "ხმის გამორთვა / Turn voice off" : "ხმის ჩართვა / Turn voice on"}
                  title={voiceEnabled ? "ხმა ჩართულია" : "ხმა გამორთულია"}
                >
                  {voiceEnabled ? (
                    <Volume2 className="h-4 w-4 text-primary" />
                  ) : (
                    <VolumeX className="h-4 w-4" />
                  )}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setIsOpen(false)}
                  aria-label="ჩაკეცვა / Minimize"
                >
                  <Minimize2 className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setIsOpen(false)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3" ref={scrollRef}>
              {messages.map((message, index) => (
                <div
                  key={index}
                  className={`flex gap-2 ${
                    message.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  {message.role === "assistant" && (
                    <Avatar className="h-7 w-7 flex-shrink-0">
                      <AvatarImage src={ninaAvatar} alt="ნინა" />
                      <AvatarFallback className="bg-primary/10 text-primary text-xs">ნი</AvatarFallback>
                    </Avatar>
                  )}
                  
                  <div
                    className={`rounded-2xl px-3 py-2 max-w-[75%] ${
                      message.role === "user"
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-foreground"
                    }`}
                  >
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">
                      {message.content}
                    </p>
                    {message.role === "assistant" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="mt-1 h-6 gap-1 px-1.5 text-xs text-muted-foreground hover:text-foreground"
                        onClick={() =>
                          speakingIndex === index ? stopSpeaking() : void speak(message.content, index)
                        }
                        aria-label={speakingIndex === index ? "გაჩერება / Stop" : "მოსმენა / Listen"}
                      >
                        {speakingIndex === index ? (
                          <>
                            <Square className="h-3 w-3" /> გაჩერება
                          </>
                        ) : (
                          <>
                            <Play className="h-3 w-3" /> მოსმენა
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                  
                  {message.role === "user" && (
                    <Avatar className="h-7 w-7 flex-shrink-0">
                      <AvatarFallback className="bg-accent/10 text-accent">
                        <User className="h-3.5 w-3.5" />
                      </AvatarFallback>
                    </Avatar>
                  )}
                </div>
              ))}
              
              {isLoading && (
                <div className="flex gap-2 justify-start">
                  <Avatar className="h-7 w-7 flex-shrink-0">
                    <AvatarImage src={ninaAvatar} alt="ნინა" />
                    <AvatarFallback className="bg-primary/10 text-primary text-xs">ნი</AvatarFallback>
                  </Avatar>
                  <div className="rounded-2xl px-3 py-2 bg-muted">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  </div>
                </div>
              )}
            </div>

            {/* Input */}
            <div className="p-3 border-t bg-muted/30">
              <form onSubmit={handleSubmit} className="flex gap-2">
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="დაწერეთ შეკითხვა..."
                  disabled={isLoading}
                  className="flex-1 text-sm"
                />
                <Button 
                  type="submit" 
                  disabled={isLoading || !input.trim()}
                  size="icon"
                  className="shrink-0"
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default NinaChatWidget;
