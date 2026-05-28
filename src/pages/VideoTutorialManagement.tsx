import { useState, useEffect } from "react";
import { Plus, Edit, Trash2, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";

interface VideoTutorial {
  id: string;
  title: string;
  description: string;
  duration: string;
  category: string;
  video_url: string;
  thumbnail?: string;
  created_at: string;
}

const categories = ["თანამშრომლები", "დასწრება", "შვებულება", "ფინანსები", "გრაფიკები", "ანგარიშები"];

export default function VideoTutorialManagement() {
  const [videos, setVideos] = useState<VideoTutorial[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingVideo, setEditingVideo] = useState<VideoTutorial | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    duration: "",
    category: "",
    video_url: "",
  });

  useEffect(() => {
    fetchVideos();
  }, []);

  const fetchVideos = async () => {
    try {
      const { data, error } = await supabase
        .from("video_tutorials")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setVideos(data || []);
    } catch (error) {
      console.error("Error fetching videos:", error);
      toast.error("ვიდეოების ჩატვირთვა ვერ მოხერხდა");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      if (editingVideo) {
        const { error } = await supabase
          .from("video_tutorials")
          .update(formData)
          .eq("id", editingVideo.id);

        if (error) throw error;
        toast.success("ვიდეო განახლდა");
      } else {
        const { error } = await supabase
          .from("video_tutorials")
          .insert([formData]);

        if (error) throw error;
        toast.success("ვიდეო დაემატა");
      }

      setDialogOpen(false);
      resetForm();
      fetchVideos();
    } catch (error) {
      console.error("Error saving video:", error);
      toast.error("შეცდომა ვიდეოს შენახვისას");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("ნამდვილად გსურთ ამ ვიდეოს წაშლა?")) return;

    try {
      const { error } = await supabase
        .from("video_tutorials")
        .delete()
        .eq("id", id);

      if (error) throw error;
      toast.success("ვიდეო წაიშალა");
      fetchVideos();
    } catch (error) {
      console.error("Error deleting video:", error);
      toast.error("შეცდომა ვიდეოს წაშლისას");
    }
  };

  const resetForm = () => {
    setFormData({
      title: "",
      description: "",
      duration: "",
      category: "",
      video_url: "",
    });
    setEditingVideo(null);
  };

  const openEditDialog = (video: VideoTutorial) => {
    setEditingVideo(video);
    setFormData({
      title: video.title,
      description: video.description,
      duration: video.duration,
      category: video.category,
      video_url: video.video_url,
    });
    setDialogOpen(true);
  };

  const openAddDialog = () => {
    resetForm();
    setDialogOpen(true);
  };

  return (
    <div className="container mx-auto p-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Video className="h-5 w-5" />
                ვიდეო ტუტორიალების მართვა
              </CardTitle>
              <CardDescription>
                დაამატეთ და მართეთ სასწავლო ვიდეოები სისტემის მომხმარებლებისთვის
              </CardDescription>
            </div>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={openAddDialog}>
                  <Plus className="h-4 w-4 mr-2" />
                  ვიდეოს დამატება
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>
                    {editingVideo ? "ვიდეოს რედაქტირება" : "ახალი ვიდეო"}
                  </DialogTitle>
                  <DialogDescription>
                    შეიყვანეთ YouTube ვიდეოს ინფორმაცია
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit}>
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="title">სათაური</Label>
                      <Input
                        id="title"
                        value={formData.title}
                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="description">აღწერა</Label>
                      <Textarea
                        id="description"
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                        required
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="duration">ხანგრძლივობა (მაგ: 5:30)</Label>
                        <Input
                          id="duration"
                          value={formData.duration}
                          onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                          placeholder="5:30"
                          required
                        />
                      </div>
                      <div>
                        <Label htmlFor="category">კატეგორია</Label>
                        <Select
                          value={formData.category}
                          onValueChange={(value) => setFormData({ ...formData, category: value })}
                          required
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="აირჩიეთ კატეგორია" />
                          </SelectTrigger>
                          <SelectContent>
                            {categories.map((cat) => (
                              <SelectItem key={cat} value={cat}>
                                {cat}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="video_url">YouTube ვიდეოს ლინკი</Label>
                      <Input
                        id="video_url"
                        value={formData.video_url}
                        onChange={(e) => setFormData({ ...formData, video_url: e.target.value })}
                        placeholder="https://www.youtube.com/embed/..."
                        required
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        გამოიყენეთ YouTube-ის embed ფორმატი
                      </p>
                    </div>
                  </div>
                  <DialogFooter className="mt-6">
                    <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                      გაუქმება
                    </Button>
                    <Button type="submit">
                      {editingVideo ? "განახლება" : "დამატება"}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8">იტვირთება...</div>
          ) : videos.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Video className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>ვიდეო ტუტორიალები ჯერ არ დამატებულა</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>სათაური</TableHead>
                  <TableHead>კატეგორია</TableHead>
                  <TableHead>ხანგრძლივობა</TableHead>
                  <TableHead>შექმნის თარიღი</TableHead>
                  <TableHead className="text-right">მოქმედებები</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {videos.map((video) => (
                  <TableRow key={video.id}>
                    <TableCell className="font-medium">{video.title}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{video.category}</Badge>
                    </TableCell>
                    <TableCell>{video.duration}</TableCell>
                    <TableCell>
                      {new Date(video.created_at).toLocaleDateString("ka-GE")}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditDialog(video)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(video.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
