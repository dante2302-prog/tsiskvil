import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  BookOpen, Plus, Search, Edit2, Trash2, Eye, EyeOff, History,
  ChevronRight, ChevronDown, MessageSquare, Pin, Save, X, ArrowLeft, FileText,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Space = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  sort_order: number;
};

type Page = {
  id: string;
  space_id: string;
  parent_id: string | null;
  slug: string;
  title: string;
  content: string;
  excerpt: string | null;
  status: "draft" | "published" | "archived";
  tags: string[];
  is_pinned: boolean;
  sort_order: number;
  created_by: string | null;
  updated_by: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

type Version = {
  id: string;
  page_id: string;
  version_number: number;
  title: string;
  content: string;
  change_summary: string | null;
  created_at: string;
  created_by: string | null;
};

type Comment = {
  id: string;
  page_id: string;
  user_id: string;
  content: string;
  created_at: string;
};

const slugify = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .replace(/[^\w\u10A0-\u10FF\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80) || `page-${Date.now()}`;

export default function Wiki() {
  const { spaceKey, pageSlug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, userRole } = useAuth();
  const { toast } = useToast();

  const canManage = userRole === "admin" || userRole === "hr_manager";
  const mode = searchParams.get("mode"); // 'edit' | 'history' | 'new'

  const [spaces, setSpaces] = useState<Space[]>([]);
  const [pages, setPages] = useState<Page[]>([]);
  const [activeSpace, setActiveSpace] = useState<Space | null>(null);
  const [activePage, setActivePage] = useState<Page | null>(null);
  const [versions, setVersions] = useState<Version[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [newComment, setNewComment] = useState("");

  // editor state
  const [editForm, setEditForm] = useState({
    title: "",
    content: "",
    tags: "",
    status: "draft" as Page["status"],
    parent_id: "",
    is_pinned: false,
  });

  // Space creation dialog
  const [spaceDialogOpen, setSpaceDialogOpen] = useState(false);
  const [spaceForm, setSpaceForm] = useState({ key: "", name: "", description: "", color: "#6366f1" });

  // ---- Fetchers ----
  const fetchSpaces = async () => {
    const { data, error } = await supabase
      .from("wiki_spaces" as any)
      .select("*")
      .order("sort_order")
      .order("name");
    if (error) {
      toast({ title: "შეცდომა", description: "სივრცეების ჩატვირთვა ვერ მოხერხდა", variant: "destructive" });
      return [];
    }
    setSpaces((data as any[]) || []);
    return (data as any[]) || [];
  };

  const fetchPagesForSpace = async (spaceId: string) => {
    const { data, error } = await supabase
      .from("wiki_pages" as any)
      .select("*")
      .eq("space_id", spaceId)
      .order("is_pinned", { ascending: false })
      .order("sort_order")
      .order("title");
    if (error) {
      toast({ title: "შეცდომა", description: "გვერდების ჩატვირთვა ვერ მოხერხდა", variant: "destructive" });
      return [];
    }
    setPages((data as any[]) || []);
    return (data as any[]) || [];
  };

  const fetchPageBySlug = async (spaceId: string, slug: string) => {
    const { data, error } = await supabase
      .from("wiki_pages" as any)
      .select("*")
      .eq("space_id", spaceId)
      .eq("slug", slug)
      .maybeSingle();
    if (error) return null;
    return data as any as Page | null;
  };

  const fetchVersions = async (pageId: string) => {
    const { data } = await supabase
      .from("wiki_page_versions" as any)
      .select("*")
      .eq("page_id", pageId)
      .order("version_number", { ascending: false });
    setVersions(((data as any[]) || []) as Version[]);
  };

  const fetchComments = async (pageId: string) => {
    const { data } = await supabase
      .from("wiki_page_comments" as any)
      .select("*")
      .eq("page_id", pageId)
      .order("created_at");
    setComments(((data as any[]) || []) as Comment[]);
  };

  // ---- Initial load ----
  useEffect(() => {
    (async () => {
      setLoading(true);
      const sp = await fetchSpaces();
      if (spaceKey) {
        const s = sp.find((x: any) => x.key === spaceKey);
        if (s) {
          setActiveSpace(s);
          const pgs = await fetchPagesForSpace(s.id);
          if (pageSlug) {
            const p = pgs.find((x: any) => x.slug === pageSlug);
            if (p) {
              setActivePage(p);
              await fetchComments(p.id);
              if (mode === "history") await fetchVersions(p.id);
              if (mode === "edit") {
                setEditForm({
                  title: p.title,
                  content: p.content,
                  tags: (p.tags || []).join(", "),
                  status: p.status,
                  parent_id: p.parent_id || "",
                  is_pinned: p.is_pinned,
                });
              }
            }
          }
        }
      }
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spaceKey, pageSlug, mode]);

  // For 'new' mode reset the form
  useEffect(() => {
    if (mode === "new" && activeSpace) {
      setEditForm({
        title: "",
        content: "# ახალი გვერდი\n\nდაიწყე წერა...",
        tags: "",
        status: "draft",
        parent_id: "",
        is_pinned: false,
      });
    }
  }, [mode, activeSpace]);

  // ---- Actions ----
  const handleCreateSpace = async () => {
    if (!spaceForm.key || !spaceForm.name) {
      toast({ title: "შეცდომა", description: "გასაღები და სახელი სავალდებულოა", variant: "destructive" });
      return;
    }
    const { error } = await supabase.from("wiki_spaces" as any).insert({
      key: slugify(spaceForm.key),
      name: spaceForm.name,
      description: spaceForm.description || null,
      color: spaceForm.color,
      created_by: user?.id,
    } as any);
    if (error) {
      toast({ title: "შეცდომა", description: "სივრცის შექმნა ვერ მოხერხდა", variant: "destructive" });
      return;
    }
    toast({ title: "შეიქმნა", description: "სივრცე დაემატა" });
    setSpaceDialogOpen(false);
    setSpaceForm({ key: "", name: "", description: "", color: "#6366f1" });
    fetchSpaces();
  };

  const handleSavePage = async () => {
    if (!editForm.title.trim() || !activeSpace) {
      toast({ title: "შეცდომა", description: "სათაური სავალდებულოა", variant: "destructive" });
      return;
    }
    const tags = editForm.tags.split(",").map((t) => t.trim()).filter(Boolean);
    const payload: any = {
      title: editForm.title.trim(),
      content: editForm.content,
      tags,
      status: editForm.status,
      parent_id: editForm.parent_id || null,
      is_pinned: editForm.is_pinned,
      updated_by: user?.id,
      published_at: editForm.status === "published" ? new Date().toISOString() : null,
    };

    if (mode === "new") {
      const baseSlug = slugify(editForm.title);
      let slug = baseSlug;
      let i = 1;
      // Find a unique slug within the space
      while (true) {
        const exists = await fetchPageBySlug(activeSpace.id, slug);
        if (!exists) break;
        slug = `${baseSlug}-${++i}`;
        if (i > 50) break;
      }
      const { data, error } = await supabase
        .from("wiki_pages" as any)
        .insert({ ...payload, space_id: activeSpace.id, slug, created_by: user?.id } as any)
        .select()
        .single();
      if (error) {
        toast({ title: "შეცდომა", description: "გვერდის შენახვა ვერ მოხერხდა", variant: "destructive" });
        return;
      }
      toast({ title: "შეიქმნა", description: "გვერდი დაემატა" });
      navigate(`/wiki/${activeSpace.key}/${(data as any).slug}`);
    } else if (activePage) {
      const { error } = await supabase
        .from("wiki_pages" as any)
        .update(payload as any)
        .eq("id", activePage.id);
      if (error) {
        toast({ title: "შეცდომა", description: "ცვლილების შენახვა ვერ მოხერხდა", variant: "destructive" });
        return;
      }
      toast({ title: "შენახულია", description: "გვერდი განახლდა" });
      navigate(`/wiki/${activeSpace.key}/${activePage.slug}`);
    }
  };

  const handleDeletePage = async () => {
    if (!activePage || !activeSpace) return;
    if (!confirm(`დარწმუნებული ხართ რომ გსურთ "${activePage.title}"-ის წაშლა?`)) return;
    const { error } = await supabase.from("wiki_pages" as any).delete().eq("id", activePage.id);
    if (error) {
      toast({ title: "შეცდომა", description: "წაშლა ვერ მოხერხდა", variant: "destructive" });
      return;
    }
    toast({ title: "წაიშალა" });
    navigate(`/wiki/${activeSpace.key}`);
  };

  const handleRestoreVersion = async (v: Version) => {
    if (!activePage || !canManage) return;
    if (!confirm(`აღდგენა ვერსიის #${v.version_number}-დან?`)) return;
    const { error } = await supabase
      .from("wiki_pages" as any)
      .update({ title: v.title, content: v.content, updated_by: user?.id } as any)
      .eq("id", activePage.id);
    if (error) {
      toast({ title: "შეცდომა", description: "აღდგენა ვერ მოხერხდა", variant: "destructive" });
      return;
    }
    toast({ title: "აღდგენილია", description: `ვერსია #${v.version_number}` });
    navigate(`/wiki/${activeSpace!.key}/${activePage.slug}`);
  };

  const handleAddComment = async () => {
    if (!activePage || !newComment.trim() || !user) return;
    const { error } = await supabase.from("wiki_page_comments" as any).insert({
      page_id: activePage.id,
      user_id: user.id,
      content: newComment.trim(),
    } as any);
    if (error) {
      toast({ title: "შეცდომა", description: "კომენტარის დამატება ვერ მოხერხდა", variant: "destructive" });
      return;
    }
    setNewComment("");
    fetchComments(activePage.id);
  };

  const handleDeleteComment = async (id: string) => {
    const { error } = await supabase.from("wiki_page_comments" as any).delete().eq("id", id);
    if (error) { toast({ title: "შეცდომა: ცვლილება ვერ შეინახა", variant: "destructive" }); return; }
    if (activePage) fetchComments(activePage.id);
  };

  // ---- Filtered ----
  const filteredPages = useMemo(() => {
    if (!search.trim()) return pages.filter((p) => canManage || p.status === "published");
    const q = search.toLowerCase();
    return pages.filter(
      (p) =>
        (canManage || p.status === "published") &&
        (p.title.toLowerCase().includes(q) ||
          p.content.toLowerCase().includes(q) ||
          (p.tags || []).some((t) => t.toLowerCase().includes(q)))
    );
  }, [pages, search, canManage]);

  const statusBadge = (s: Page["status"]) => {
    const map = {
      draft: { label: "ჩერნოვიკი", cls: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20" },
      published: { label: "გამოქვეყნებული", cls: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" },
      archived: { label: "არქივი", cls: "bg-slate-500/10 text-slate-600 border-slate-500/20" },
    }[s];
    return <Badge variant="outline" className={map.cls}>{map.label}</Badge>;
  };

  // ---- Renders ----
  if (loading) {
    return <div className="container mx-auto p-6 text-muted-foreground">იტვირთება...</div>;
  }

  // === Home: list of spaces ===
  if (!spaceKey) {
    return (
      <div className="container mx-auto p-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <BookOpen className="h-8 w-8 text-primary" />
              შიდა ცოდნის ბაზა
            </h1>
            <p className="text-muted-foreground mt-1">
              კომპანიის პოლიტიკები, ინსტრუქციები და სახელმძღვანელოები ერთ სივრცეში
            </p>
          </div>
          {canManage && (
            <Button onClick={() => setSpaceDialogOpen(true)} className="gap-2">
              <Plus className="h-4 w-4" /> ახალი სივრცე
            </Button>
          )}
        </div>

        {spaces.length === 0 ? (
          <Card className="p-12 text-center">
            <BookOpen className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">სივრცეები ჯერ არ არის</p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {spaces.map((s) => (
              <Link key={s.id} to={`/wiki/${s.key}`}>
                <Card className="hover:shadow-md transition-all hover:border-primary/40 h-full">
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <div
                        className="rounded-lg p-3"
                        style={{ backgroundColor: `${s.color}20`, color: s.color || undefined }}
                      >
                        <BookOpen className="h-6 w-6" />
                      </div>
                      <CardTitle className="text-xl">{s.name}</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground line-clamp-2 min-h-[2.5rem]">
                      {s.description || "სივრცე გვერდებისთვის"}
                    </p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}

        {/* Space creation dialog */}
        <Dialog open={spaceDialogOpen} onOpenChange={setSpaceDialogOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>ახალი სივრცე</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>გასაღები (slug) *</Label>
                <Input
                  value={spaceForm.key}
                  onChange={(e) => setSpaceForm((f) => ({ ...f, key: e.target.value }))}
                  placeholder="მაგ: marketing"
                />
              </div>
              <div>
                <Label>სახელი *</Label>
                <Input
                  value={spaceForm.name}
                  onChange={(e) => setSpaceForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="მარკეტინგი"
                />
              </div>
              <div>
                <Label>აღწერა</Label>
                <Textarea
                  value={spaceForm.description}
                  onChange={(e) => setSpaceForm((f) => ({ ...f, description: e.target.value }))}
                  rows={3}
                />
              </div>
              <div>
                <Label>ფერი</Label>
                <Input
                  type="color"
                  value={spaceForm.color}
                  onChange={(e) => setSpaceForm((f) => ({ ...f, color: e.target.value }))}
                  className="h-10 w-20"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setSpaceDialogOpen(false)}>გაუქმება</Button>
              <Button onClick={handleCreateSpace}>შენახვა</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  if (!activeSpace) {
    return (
      <div className="container mx-auto p-6">
        <p className="text-muted-foreground">სივრცე ვერ მოიძებნა</p>
        <Button variant="link" onClick={() => navigate("/wiki")}>დაბრუნება</Button>
      </div>
    );
  }

  // === Space view OR Page view ===
  return (
    <div className="container mx-auto p-4 lg:p-6">
      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6">
        {/* Sidebar: page tree */}
        <aside className="space-y-3">
          <Button variant="ghost" size="sm" className="gap-2" onClick={() => navigate("/wiki")}>
            <ArrowLeft className="h-4 w-4" /> ყველა სივრცე
          </Button>
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <div
                  className="rounded p-1.5"
                  style={{ backgroundColor: `${activeSpace.color}20`, color: activeSpace.color || undefined }}
                >
                  <BookOpen className="h-4 w-4" />
                </div>
                <CardTitle className="text-base">{activeSpace.name}</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="relative">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  className="pl-8 h-9"
                  placeholder="ძებნა გვერდებში..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              {canManage && (
                <Button
                  size="sm"
                  className="w-full gap-2"
                  onClick={() => navigate(`/wiki/${activeSpace.key}?mode=new`)}
                >
                  <Plus className="h-4 w-4" /> ახალი გვერდი
                </Button>
              )}
              <div className="space-y-1 max-h-[60vh] overflow-y-auto pt-2">
                {filteredPages.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-4 text-center">გვერდები არ არის</p>
                ) : (
                  filteredPages.map((p) => (
                    <Link
                      key={p.id}
                      to={`/wiki/${activeSpace.key}/${p.slug}`}
                      className={`flex items-center gap-2 px-2 py-1.5 rounded text-sm hover:bg-accent transition-colors ${
                        activePage?.id === p.id ? "bg-accent font-medium" : ""
                      }`}
                    >
                      {p.is_pinned && <Pin className="h-3 w-3 text-primary shrink-0" />}
                      <FileText className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      <span className="truncate flex-1">{p.title}</span>
                      {p.status !== "published" && (
                        <EyeOff className="h-3 w-3 text-muted-foreground shrink-0" />
                      )}
                    </Link>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </aside>

        {/* Main content */}
        <main className="min-w-0">
          {/* New / Edit mode */}
          {(mode === "new" || mode === "edit") && canManage && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <CardTitle>{mode === "new" ? "ახალი გვერდი" : "გვერდის რედაქტირება"}</CardTitle>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
                      <X className="h-4 w-4 mr-1" /> გაუქმება
                    </Button>
                    <Button size="sm" onClick={handleSavePage}>
                      <Save className="h-4 w-4 mr-1" /> შენახვა
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label>სათაური *</Label>
                  <Input
                    value={editForm.title}
                    onChange={(e) => setEditForm((f) => ({ ...f, title: e.target.value }))}
                    placeholder="გვერდის სათაური"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <Label>სტატუსი</Label>
                    <Select
                      value={editForm.status}
                      onValueChange={(v) => setEditForm((f) => ({ ...f, status: v as Page["status"] }))}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="draft">ჩერნოვიკი</SelectItem>
                        <SelectItem value="published">გამოქვეყნება</SelectItem>
                        <SelectItem value="archived">არქივი</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>მშობელი გვერდი</Label>
                    <Select
                      value={editForm.parent_id || "none"}
                      onValueChange={(v) => setEditForm((f) => ({ ...f, parent_id: v === "none" ? "" : v }))}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">- ფესვი -</SelectItem>
                        {pages
                          .filter((p) => p.id !== activePage?.id)
                          .map((p) => (
                            <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>თეგები (მძიმით)</Label>
                    <Input
                      value={editForm.tags}
                      onChange={(e) => setEditForm((f) => ({ ...f, tags: e.target.value }))}
                      placeholder="policy, hr, onboarding"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="pinned"
                    checked={editForm.is_pinned}
                    onChange={(e) => setEditForm((f) => ({ ...f, is_pinned: e.target.checked }))}
                  />
                  <Label htmlFor="pinned" className="cursor-pointer">მიამაგრე ზევით</Label>
                </div>
                <Tabs defaultValue="edit">
                  <TabsList>
                    <TabsTrigger value="edit">რედაქტირება</TabsTrigger>
                    <TabsTrigger value="preview">გადახედვა</TabsTrigger>
                  </TabsList>
                  <TabsContent value="edit">
                    <Textarea
                      value={editForm.content}
                      onChange={(e) => setEditForm((f) => ({ ...f, content: e.target.value }))}
                      rows={20}
                      placeholder="დაწერე გვერდის შინაარსი markdown-ში..."
                      className="font-mono text-sm"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      მხარდაჭერილია Markdown: **bold**, # სათაური, - სია, [link](url), ცხრილები, code blocks.
                    </p>
                  </TabsContent>
                  <TabsContent value="preview">
                    <div className="prose prose-sm dark:prose-invert max-w-none border rounded-md p-4 min-h-[300px]">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{editForm.content || "_(ცარიელია)_"}</ReactMarkdown>
                    </div>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          )}

          {/* History mode */}
          {mode === "history" && activePage && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <History className="h-5 w-5" /> ვერსიების ისტორია - {activePage.title}
                  </CardTitle>
                  <Button variant="outline" size="sm" onClick={() => navigate(`/wiki/${activeSpace.key}/${activePage.slug}`)}>
                    <ArrowLeft className="h-4 w-4 mr-1" /> დაბრუნება გვერდზე
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {versions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">ვერსიები არ არის</p>
                ) : (
                  <div className="space-y-2">
                    {versions.map((v) => (
                      <Card key={v.id} className="p-3">
                        <div className="flex items-center justify-between gap-3 flex-wrap">
                          <div>
                            <div className="font-medium">ვერსია #{v.version_number}</div>
                            <div className="text-xs text-muted-foreground">
                              {new Date(v.created_at).toLocaleString("ka-GE")}
                            </div>
                            <div className="text-sm mt-1">{v.title}</div>
                          </div>
                          {canManage && (
                            <Button variant="outline" size="sm" onClick={() => handleRestoreVersion(v)}>
                              აღდგენა
                            </Button>
                          )}
                        </div>
                        <details className="mt-2">
                          <summary className="cursor-pointer text-xs text-muted-foreground">შინაარსის ნახვა</summary>
                          <div className="prose prose-sm dark:prose-invert max-w-none mt-2 p-3 bg-muted/30 rounded">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>{v.content}</ReactMarkdown>
                          </div>
                        </details>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Space overview (no page selected, no mode) */}
          {!pageSlug && !mode && (
            <Card>
              <CardHeader>
                <CardTitle className="text-2xl">{activeSpace.name}</CardTitle>
                {activeSpace.description && (
                  <p className="text-muted-foreground">{activeSpace.description}</p>
                )}
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-3">
                  ამ სივრცეში: {filteredPages.length} გვერდი
                </p>
                {filteredPages.filter((p) => p.is_pinned).length > 0 && (
                  <div className="mb-4">
                    <h3 className="font-semibold mb-2 flex items-center gap-2">
                      <Pin className="h-4 w-4" /> მიმაგრებული
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {filteredPages.filter((p) => p.is_pinned).map((p) => (
                        <Link
                          key={p.id}
                          to={`/wiki/${activeSpace.key}/${p.slug}`}
                          className="p-3 border rounded hover:border-primary/40 transition-colors"
                        >
                          <div className="font-medium">{p.title}</div>
                          {p.excerpt && <p className="text-xs text-muted-foreground line-clamp-2">{p.excerpt}</p>}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Page view */}
          {pageSlug && activePage && !mode && (
            <article className="space-y-4">
              <Card>
                <CardHeader>
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="space-y-2 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {statusBadge(activePage.status)}
                        {activePage.is_pinned && (
                          <Badge variant="outline" className="gap-1">
                            <Pin className="h-3 w-3" /> მიმაგრებული
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="text-2xl break-words">{activePage.title}</CardTitle>
                      <p className="text-xs text-muted-foreground">
                        ბოლო განახლება: {new Date(activePage.updated_at).toLocaleString("ka-GE")}
                      </p>
                    </div>
                    {canManage && (
                      <div className="flex gap-2 flex-wrap">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/wiki/${activeSpace.key}/${activePage.slug}?mode=edit`)}
                        >
                          <Edit2 className="h-4 w-4 mr-1" /> რედაქტირება
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/wiki/${activeSpace.key}/${activePage.slug}?mode=history`)}
                        >
                          <History className="h-4 w-4 mr-1" /> ისტორია
                        </Button>
                        <Button variant="outline" size="sm" className="text-destructive" onClick={handleDeletePage}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="prose prose-sm md:prose-base dark:prose-invert max-w-none">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {activePage.content || "_(ცარიელია)_"}
                    </ReactMarkdown>
                  </div>
                  {activePage.tags?.length > 0 && (
                    <div className="flex gap-1 flex-wrap mt-6 pt-4 border-t">
                      {activePage.tags.map((t) => (
                        <Badge key={t} variant="secondary">{t}</Badge>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Comments */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <MessageSquare className="h-4 w-4" /> კომენტარები ({comments.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {comments.length === 0 ? (
                    <p className="text-sm text-muted-foreground">კომენტარები ჯერ არ არის</p>
                  ) : (
                    comments.map((c) => (
                      <div key={c.id} className="border rounded p-3">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs text-muted-foreground">
                            {new Date(c.created_at).toLocaleString("ka-GE")}
                          </span>
                          {(c.user_id === user?.id || canManage) && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 px-2"
                              onClick={() => handleDeleteComment(c.id)}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          )}
                        </div>
                        <p className="text-sm whitespace-pre-wrap">{c.content}</p>
                      </div>
                    ))
                  )}
                  <div className="flex gap-2 pt-2 border-t">
                    <Textarea
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      placeholder="დაწერე კომენტარი..."
                      rows={2}
                      className="flex-1"
                    />
                    <Button onClick={handleAddComment} disabled={!newComment.trim()}>
                      გაგზავნა
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </article>
          )}
        </main>
      </div>
    </div>
  );
}
