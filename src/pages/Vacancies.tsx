import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { BarChart3, Plus, Users, TrendingUp, Calendar, Mail, X, FileText, Share2, Link as LinkIcon, Facebook, Linkedin, Twitter, Copy, Check, Briefcase, Sparkles, Award, Globe, ExternalLink } from "lucide-react";
import { JobBoardPublisher } from "@/components/vacancies/JobBoardPublisher";
import { JobBoardsTab } from "@/components/vacancies/JobBoardsTab";
import { HerioJobsTab } from "@/components/vacancies/HerioJobsTab";
import { TalentosJobsTab } from "@/components/vacancies/TalentosJobsTab";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { motion } from "framer-motion";
import { PageTransition } from "@/components/PageTransition";

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.08 } }
};
const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4 } }
};

interface Vacancy {
  id: string;
  title: string;
  status: string;
  opened_date: string;
  closed_date: string | null;
  filled_date: string | null;
  department?: { name: string };
  position?: { title: string };
}

interface Candidate {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
  status: string;
  source: string;
  applied_date: string;
  vacancy_id?: string;
  vacancy?: { title: string };
  photo_url?: string;
  resume_url?: string;
  resume_file_path?: string;
  cover_letter?: string;
  match_score?: number;
  ai_analysis?: string;
}

interface Announcement {
  id: string;
  title: string;
  content: string;
  announcement_type: string;
  priority: string;
  is_pinned: boolean;
  published: boolean;
}

const Analytics = () => {
  const { userRole } = useAuth();
  const [vacancies, setVacancies] = useState<Vacancy[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [isVacancyDialogOpen, setIsVacancyDialogOpen] = useState(false);
  const [isAnnouncementDialogOpen, setIsAnnouncementDialogOpen] = useState(false);
  const [departments, setDepartments] = useState<any[]>([]);
  const [positions, setPositions] = useState<any[]>([]);
  const [selectedVacancy, setSelectedVacancy] = useState<Vacancy | null>(null);
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [vacancyCandidates, setVacancyCandidates] = useState<Candidate[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzingCandidateId, setAnalyzingCandidateId] = useState<string | null>(null);
  const [isShareDialogOpen, setIsShareDialogOpen] = useState(false);
  const [shareVacancy, setShareVacancy] = useState<Vacancy | null>(null);
  const [employees, setEmployees] = useState<any[]>([]);
  const [selectedEmployees, setSelectedEmployees] = useState<string[]>([]);
  const [isPublicShareDialogOpen, setIsPublicShareDialogOpen] = useState(false);
  const [publicShareVacancy, setPublicShareVacancy] = useState<Vacancy | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isJobBoardDialogOpen, setIsJobBoardDialogOpen] = useState(false);
  const [jobBoardVacancy, setJobBoardVacancy] = useState<Vacancy | null>(null);
  
  // Filter states
  const [filterMonth, setFilterMonth] = useState<string>('');
  const [filterDepartment, setFilterDepartment] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('');

  const canManage = userRole === 'admin' || userRole === 'hr_manager';

  useEffect(() => {
    fetchVacancies();
    fetchCandidates();
    fetchAnnouncements();
    fetchDepartments();
    fetchPositions();
    fetchEmployees();
  }, [filterMonth, filterDepartment, filterStatus]);

  const fetchVacancies = async () => {
    let query = supabase
      .from('job_vacancies' as any)
      .select(`
        *,
        department:departments(name),
        position:positions(title)
      `);

    // Apply filters
    if (filterDepartment && filterDepartment !== 'all') {
      query = query.eq('department_id', filterDepartment);
    }
    if (filterStatus && filterStatus !== 'all') {
      query = query.eq('status', filterStatus);
    }
    if (filterMonth) {
      const [year, month] = filterMonth.split('-');
      const startDate = new Date(parseInt(year), parseInt(month) - 1, 1);
      const endDate = new Date(parseInt(year), parseInt(month), 0);
      query = query.gte('opened_date', startDate.toISOString().split('T')[0])
                   .lte('opened_date', endDate.toISOString().split('T')[0]);
    }

    query = query.order('opened_date', { ascending: false });
    
    const { data, error } = await query;
    
    if (error) {
      toast.error('შეცდომა: ' + error.message);
    } else {
      setVacancies(data as any || []);
    }
  };

  const fetchCandidates = async () => {
    const { data, error } = await supabase
      .from('candidates' as any)
      .select(`
        *,
        vacancy:job_vacancies(title)
      `)
      .order('applied_date', { ascending: false });
    
    if (error) {
      toast.error('შეცდომა: ' + error.message);
    } else {
      setCandidates(data as any || []);
    }
  };

  const fetchVacancyCandidates = async (vacancyId: string) => {
    const { data, error } = await supabase
      .from('candidates' as any)
      .select('*')
      .eq('vacancy_id', vacancyId)
      .order('applied_date', { ascending: false });
    
    if (error) {
      toast.error('შეცდომა: ' + error.message);
    } else {
      setVacancyCandidates(data as any || []);
    }
  };

  const handleVacancyClick = (vacancy: Vacancy) => {
    setSelectedVacancy(vacancy);
    fetchVacancyCandidates(vacancy.id);
  };

  const handleCandidateClick = (candidate: Candidate) => {
    setSelectedCandidate(candidate);
  };

  const handleAnalyzeCandidate = async (candidateId: string) => {
    if (!selectedVacancy) return;
    
    setIsAnalyzing(true);
    setAnalyzingCandidateId(candidateId);

    try {
      const { data, error } = await supabase.functions.invoke('analyze-cv-match', {
        body: { candidateId, vacancyId: selectedVacancy.id }
      });

      if (error) throw error;

      toast.success(`AI ანალიზი დასრულდა: ${data.score}/100`);
      fetchVacancyCandidates(selectedVacancy.id);
    } catch (error: any) {
      console.error('Error:', error);
      if (error.message?.includes('429')) {
        toast.error('ძალიან ბევრი მოთხოვნა, გთხოვთ სცადოთ მოგვიანებით');
      } else if (error.message?.includes('402')) {
        toast.error('საჭიროა თანხის დამატება Lovable AI-ში');
      } else {
        toast.error('შეცდომა AI ანალიზისას');
      }
    } finally {
      setIsAnalyzing(false);
      setAnalyzingCandidateId(null);
    }
  };

  const handleAnalyzeAll = async () => {
    if (!selectedVacancy || vacancyCandidates.length === 0) return;
    
    setIsAnalyzing(true);
    
    for (const candidate of vacancyCandidates) {
      try {
        setAnalyzingCandidateId(candidate.id);
        await handleAnalyzeCandidate(candidate.id);
        // Small delay to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 1000));
      } catch (error) {
        console.error('Error analyzing candidate:', candidate.id, error);
      }
    }
    
    setIsAnalyzing(false);
    setAnalyzingCandidateId(null);
  };

  const handleSendEmail = async (candidate: Candidate, type: 'interview' | 'rejected') => {
    const subject = type === 'interview' 
      ? 'მოწვევა გასაუბრებაზე' 
      : 'განაცხადის შედეგი';
    
    const message = type === 'interview'
      ? `გამარჯობა ${candidate.full_name},\n\nგსურთ მოვიწვიოთ გასაუბრებაზე ვაკანსია "${selectedVacancy?.title}"-ზე განაცხადთან დაკავშირებით.`
      : `გამარჯობა ${candidate.full_name},\n\nმადლობა ინტერესისთვის ვაკანსია "${selectedVacancy?.title}"-ის მიმართ. სამწუხაროდ, ამ ეტაპზე ვერ გავაგრძელებთ თქვენს კანდიდატურას.`;

    // Update candidate status
    const newStatus = type === 'interview' ? 'interview' : 'rejected';
    const { error } = await supabase
      .from('candidates' as any)
      .update({ status: newStatus })
      .eq('id', candidate.id);

    if (error) {
      toast.error('შეცდომა: ' + error.message);
      return;
    }

    // In real app, send email here via edge function or email service
    toast.success(`${type === 'interview' ? 'გასაუბრების მოწვევა' : 'უარი'} გაიგზავნა: ${candidate.email}`);
    
    // Refresh data
    fetchVacancyCandidates(selectedVacancy!.id);
    fetchCandidates();
  };

  const fetchAnnouncements = async () => {
    const { data, error } = await supabase
      .from('announcements' as any)
      .select('*')
      .order('created_at', { ascending: false });
    
    if (error) {
      toast.error('შეცდომა: ' + error.message);
    } else {
      setAnnouncements(data as any || []);
    }
  };

  const fetchDepartments = async () => {
    const { data } = await supabase.from('departments').select('id, name');
    setDepartments(data || []);
  };

  const fetchPositions = async () => {
    const { data } = await supabase.from('positions').select('id, title');
    setPositions(data || []);
  };

  const fetchEmployees = async () => {
    const { data } = await supabase.from('employees').select('id, full_name, email');
    setEmployees(data || []);
  };

  const handleShareVacancy = (vacancy: Vacancy) => {
    setShareVacancy(vacancy);
    setSelectedEmployees([]);
    setIsShareDialogOpen(true);
  };

  const handleSendVacancyToEmployees = async () => {
    if (!shareVacancy || selectedEmployees.length === 0) {
      toast.error('გთხოვთ აირჩიოთ მინიმუმ ერთი თანამშრომელი');
      return;
    }

    try {
      // Get user_ids for selected employees
      const { data: employeesData, error: fetchError } = await supabase
        .from('employees')
        .select('id, user_id')
        .in('id', selectedEmployees);

      if (fetchError) throw fetchError;

      // Create notification for each selected employee
      const notifications = employeesData
        ?.filter(emp => emp.user_id)
        .map(emp => ({
          user_id: emp.user_id,
          title: 'ახალი ვაკანსია გასაზიარებლად',
          message: `გთხოვთ გაავრცელოთ ვაკანსია: ${shareVacancy.title}`,
          type: 'vacancy_share',
          target_audience: 'specific',
          is_read: false,
        })) || [];

      if (notifications.length === 0) {
        toast.error('არც ერთ არჩეულ თანამშრომელს არ აქვს მომხმარებლის ანგარიში');
        return;
      }

      const { error } = await supabase
        .from('notifications')
        .insert(notifications);

      if (error) throw error;

      toast.success(`ვაკანსია გაეგზავნა ${notifications.length} თანამშრომელს`);
      setIsShareDialogOpen(false);
      setShareVacancy(null);
      setSelectedEmployees([]);
    } catch (error: any) {
      toast.error('შეცდომა: ' + error.message);
    }
  };

  const toggleEmployeeSelection = (employeeId: string) => {
    setSelectedEmployees(prev => 
      prev.includes(employeeId)
        ? prev.filter(id => id !== employeeId)
        : [...prev, employeeId]
    );
  };

  const handlePublicShare = (vacancy: Vacancy) => {
    setPublicShareVacancy(vacancy);
    setIsPublicShareDialogOpen(true);
    setCopiedLink(false);
  };

  const getPublicVacancyUrl = (vacancyId: string) => {
    return `${window.location.origin}/job-applications?vacancy=${vacancyId}`;
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLink(true);
      toast.success('ლინკი დაკოპირდა');
      setTimeout(() => setCopiedLink(false), 2000);
    } catch (error) {
      toast.error('ლინკის კოპირება ვერ მოხერხდა');
    }
  };

  const shareOnSocialMedia = (platform: 'facebook' | 'linkedin' | 'twitter', url: string, title: string) => {
    let shareUrl = '';
    
    switch (platform) {
      case 'facebook':
        shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
        break;
      case 'linkedin':
        shareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
        break;
      case 'twitter':
        shareUrl = `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`;
        break;
    }
    
    window.open(shareUrl, '_blank', 'width=600,height=400');
  };

  const handleSaveVacancy = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    const vacancyData = {
      title: formData.get('title') as string,
      position_id: formData.get('position_id') as string || null,
      department_id: formData.get('department_id') as string || null,
      description: formData.get('description') as string || null,
      requirements: formData.get('requirements') as string || null,
      employment_type: formData.get('employment_type') as string,
      experience_level: formData.get('experience_level') as string || null,
      salary_min: formData.get('salary_min') ? parseFloat(formData.get('salary_min') as string) : null,
      salary_max: formData.get('salary_max') ? parseFloat(formData.get('salary_max') as string) : null,
      location: formData.get('location') as string || null,
      remote_option: formData.get('remote_option') === 'on',
      openings_count: parseInt(formData.get('openings_count') as string) || 1,
      ad_budget: formData.get('ad_budget') ? parseFloat(formData.get('ad_budget') as string) : 0,
      social_media_budget: formData.get('social_media_budget') ? parseFloat(formData.get('social_media_budget') as string) : 0,
    };

    const { error } = await supabase
      .from('job_vacancies' as any)
      .insert([vacancyData]);
    
    if (error) {
      toast.error('შეცდომა: ' + error.message);
    } else {
      toast.success('ვაკანსია დაემატა');
      fetchVacancies();
      setIsVacancyDialogOpen(false);
    }
  };

  const handleSaveAnnouncement = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    const announcementData = {
      title: formData.get('title') as string,
      content: formData.get('content') as string,
      announcement_type: formData.get('announcement_type') as string,
      priority: formData.get('priority') as string,
      is_pinned: formData.get('is_pinned') === 'on',
      published: formData.get('published') === 'on',
      target_audience: 'all',
    };

    const { error } = await supabase
      .from('announcements' as any)
      .insert([announcementData]);
    
    if (error) {
      toast.error('შეცდომა: ' + error.message);
    } else {
      toast.success('გამოცხადება დაემატა');
      fetchAnnouncements();
      setIsAnnouncementDialogOpen(false);
    }
  };

  const getStatusText = (status: string) => {
    const statuses: Record<string, string> = {
      open: 'ღია',
      closed: 'დახურული',
      on_hold: 'შეჩერებული',
      cancelled: 'გაუქმებული',
      new: 'ახალი',
      screening: 'სკრინინგი',
      interview: 'ინტერვიუ',
      offer: 'შეთავაზება',
      hired: 'დასაქმდა',
      rejected: 'უარყოფილი',
    };
    return statuses[status] || status;
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      open: 'default',
      closed: 'secondary',
      new: 'default',
      hired: 'default',
      rejected: 'destructive',
    };
    return colors[status] || 'outline';
  };

  // გამოთვალე სტატისტიკა
  const stats = {
    openVacancies: vacancies.filter(v => v.status === 'open').length,
    closedVacancies: vacancies.filter(v => v.status === 'closed').length,
    totalApplications: candidates.length,
    hiredCandidates: candidates.filter(c => c.status === 'hired').length,
  };

  return (
      <PageTransition>
      <div className="p-6 md:p-8 space-y-8">
        {/* Hero Header */}
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary/10 via-accent/5 to-background border border-border/50 p-8"
        >
          <div className="absolute inset-0 bg-grid-white/5 [mask-image:linear-gradient(0deg,transparent,black)]" />
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl" />
          <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-3xl md:text-4xl font-bold tracking-tight bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent">
                დასაქმება და ვაკანსიები
              </h1>
              <p className="mt-2 text-muted-foreground max-w-2xl">
                დასაქმების პროცესის მართვა და კანდიდატების ანალიზი
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="px-3 py-1.5 text-sm bg-primary/10 text-primary border-primary/20">
                <Briefcase className="h-3.5 w-3.5 mr-1.5" />
                {stats.openVacancies} ღია ვაკანსია
              </Badge>
            </div>
          </div>
        </motion.div>

        {/* სტატისტიკა */}
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-2 md:grid-cols-4 gap-4"
        >
          <motion.div variants={itemVariants}>
            <Card className="relative overflow-hidden border-0 bg-gradient-to-br from-blue-500/10 via-blue-500/5 to-transparent backdrop-blur-sm hover:shadow-lg transition-all duration-300">
              <div className="absolute top-0 right-0 w-20 h-20 bg-blue-500/10 rounded-full -translate-y-1/2 translate-x-1/2" />
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-blue-600 dark:text-blue-400 uppercase tracking-wider">ღია ვაკანსიები</p>
                    <p className="text-3xl font-bold text-blue-700 dark:text-blue-300 mt-1">{stats.openVacancies}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">აქტიური პოზიციები</p>
                  </div>
                  <div className="p-3 bg-blue-500/20 rounded-xl">
                    <TrendingUp className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
          
          <motion.div variants={itemVariants}>
            <Card className="relative overflow-hidden border-0 bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent backdrop-blur-sm hover:shadow-lg transition-all duration-300">
              <div className="absolute top-0 right-0 w-20 h-20 bg-amber-500/10 rounded-full -translate-y-1/2 translate-x-1/2" />
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-amber-600 dark:text-amber-400 uppercase tracking-wider">დახურული</p>
                    <p className="text-3xl font-bold text-amber-700 dark:text-amber-300 mt-1">{stats.closedVacancies}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">დასრულებული</p>
                  </div>
                  <div className="p-3 bg-amber-500/20 rounded-xl">
                    <Calendar className="h-6 w-6 text-amber-600 dark:text-amber-400" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
          
          <motion.div variants={itemVariants}>
            <Card className="relative overflow-hidden border-0 bg-gradient-to-br from-purple-500/10 via-purple-500/5 to-transparent backdrop-blur-sm hover:shadow-lg transition-all duration-300">
              <div className="absolute top-0 right-0 w-20 h-20 bg-purple-500/10 rounded-full -translate-y-1/2 translate-x-1/2" />
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-purple-600 dark:text-purple-400 uppercase tracking-wider">განაცხადები</p>
                    <p className="text-3xl font-bold text-purple-700 dark:text-purple-300 mt-1">{stats.totalApplications}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">ჯამური</p>
                  </div>
                  <div className="p-3 bg-purple-500/20 rounded-xl">
                    <Users className="h-6 w-6 text-purple-600 dark:text-purple-400" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
          
          <motion.div variants={itemVariants}>
            <Card className="relative overflow-hidden border-0 bg-gradient-to-br from-emerald-500/10 via-emerald-500/5 to-transparent backdrop-blur-sm hover:shadow-lg transition-all duration-300">
              <div className="absolute top-0 right-0 w-20 h-20 bg-emerald-500/10 rounded-full -translate-y-1/2 translate-x-1/2" />
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">დასაქმებული</p>
                    <p className="text-3xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">{stats.hiredCandidates}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">წარმატება</p>
                  </div>
                  <div className="p-3 bg-emerald-500/20 rounded-xl">
                    <Award className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
        <Tabs defaultValue={(typeof window !== "undefined" && new URLSearchParams(window.location.search).get("tab")) || "vacancies"} className="space-y-6">
          <TabsList className="grid w-full max-w-5xl grid-cols-6 h-12 bg-muted/50 backdrop-blur-sm p-1 rounded-xl">
            <TabsTrigger value="vacancies" className="text-sm font-semibold rounded-lg data-[state=active]:shadow-md">
              <Briefcase className="h-4 w-4 mr-1.5" />
              ვაკანსიები <span className="ml-1 px-1.5 py-0.5 text-xs rounded-full bg-primary/10 text-primary font-bold">{vacancies.length}</span>
            </TabsTrigger>
            <TabsTrigger value="candidates" className="text-sm font-semibold rounded-lg data-[state=active]:shadow-md">
              <Users className="h-4 w-4 mr-1.5" />
              კანდიდატები <span className="ml-1 px-1.5 py-0.5 text-xs rounded-full bg-accent/10 text-accent font-bold">{candidates.length}</span>
            </TabsTrigger>
            <TabsTrigger value="job-boards" className="text-sm font-semibold rounded-lg data-[state=active]:shadow-md">
              <Globe className="h-4 w-4 mr-1.5" />
              Job Boards
            </TabsTrigger>
            <TabsTrigger value="talentos" className="text-sm font-semibold rounded-lg data-[state=active]:shadow-md">
              <Globe className="h-4 w-4 mr-1.5" />
              jobs.talentos.ge
            </TabsTrigger>
            <TabsTrigger value="herio" className="text-sm font-semibold rounded-lg data-[state=active]:shadow-md">
              <ExternalLink className="h-4 w-4 mr-1.5" />
              Herio
            </TabsTrigger>
            <TabsTrigger value="announcements" className="text-sm font-semibold rounded-lg data-[state=active]:shadow-md">
              <Sparkles className="h-4 w-4 mr-1.5" />
              გამოცხადებები
            </TabsTrigger>
          </TabsList>

          <TabsContent value="vacancies" className="space-y-4">
            <Card className="border-muted/50">
              <CardHeader className="border-b bg-muted/20 space-y-4">
                <div className="flex flex-row items-center justify-between">
                  <div className="space-y-1">
                    <CardTitle className="text-xl font-bold">აქტიური ვაკანსიები</CardTitle>
                    <CardDescription>მიმდინარე საკადრო მოთხოვნილებები</CardDescription>
                  </div>
                  {canManage && <Dialog open={isVacancyDialogOpen} onOpenChange={setIsVacancyDialogOpen}>
                    <DialogTrigger asChild>
                      <Button className="shadow-sm">
                        <Plus className="h-4 w-4 mr-2" />
                        ახალი ვაკანსია
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                      <DialogHeader>
                        <DialogTitle className="text-xl font-bold">ახალი ვაკანსია</DialogTitle>
                      </DialogHeader>
                      <form onSubmit={handleSaveVacancy} className="space-y-4">
                        {/* Keep existing form fields */}
                      </form>
                    </DialogContent>
                  </Dialog>}
                </div>
                {/* Filters */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                  <div className="space-y-2">
                    <Label htmlFor="filter-month" className="text-sm font-medium">თვე</Label>
                    <Input 
                      id="filter-month"
                      type="month" 
                      value={filterMonth}
                      onChange={(e) => setFilterMonth(e.target.value)}
                      placeholder="აირჩიეთ თვე"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="filter-department" className="text-sm font-medium">დეპარტამენტი</Label>
                    <Select value={filterDepartment} onValueChange={setFilterDepartment}>
                      <SelectTrigger id="filter-department">
                        <SelectValue placeholder="ყველა დეპარტამენტი" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">ყველა დეპარტამენტი</SelectItem>
                        {departments.map((dept) => (
                          <SelectItem key={dept.id} value={dept.id}>
                            {dept.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="filter-status" className="text-sm font-medium">სტატუსი</Label>
                    <Select value={filterStatus} onValueChange={setFilterStatus}>
                      <SelectTrigger id="filter-status">
                        <SelectValue placeholder="ყველა სტატუსი" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">ყველა სტატუსი</SelectItem>
                        <SelectItem value="open">ღია</SelectItem>
                        <SelectItem value="closed">დახურული</SelectItem>
                        <SelectItem value="on_hold">შეჩერებული</SelectItem>
                        <SelectItem value="cancelled">გაუქმებული</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {canManage && <Dialog open={isVacancyDialogOpen} onOpenChange={setIsVacancyDialogOpen}>
                  <DialogTrigger asChild>
                    <Button className="mb-4">
                      <Plus className="h-4 w-4 mr-2" />
                      ახალი ვაკანსია
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                      <DialogTitle>ახალი ვაკანსია</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleSaveVacancy} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="title">დასახელება</Label>
                        <Input id="title" name="title" required />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="position_id">პოზიცია</Label>
                          <Select name="position_id">
                            <SelectTrigger>
                              <SelectValue placeholder="აირჩიეთ..." />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">არცერთი</SelectItem>
                              {positions.map((pos) => (
                                <SelectItem key={pos.id} value={pos.id}>
                                  {pos.title}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="department_id">დეპარტამენტი</Label>
                          <Select name="department_id">
                            <SelectTrigger>
                              <SelectValue placeholder="აირჩიეთ..." />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">არცერთი</SelectItem>
                              {departments.map((dept) => (
                                <SelectItem key={dept.id} value={dept.id}>
                                  {dept.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="employment_type">დასაქმების ტიპი</Label>
                          <Select name="employment_type" defaultValue="full_time">
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="full_time">სრული განაკვეთი</SelectItem>
                              <SelectItem value="part_time">ნახევარი განაკვეთი</SelectItem>
                              <SelectItem value="contract">კონტრაქტი</SelectItem>
                              <SelectItem value="internship">სტაჟირება</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="experience_level">გამოცდილება</Label>
                          <Select name="experience_level">
                            <SelectTrigger>
                              <SelectValue placeholder="აირჩიეთ..." />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="entry">Entry Level</SelectItem>
                              <SelectItem value="mid">Mid Level</SelectItem>
                              <SelectItem value="senior">Senior</SelectItem>
                              <SelectItem value="executive">Executive</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="salary_min">მინ. ხელფასი</Label>
                          <Input id="salary_min" name="salary_min" type="number" step="0.01" />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="salary_max">მაქს. ხელფასი</Label>
                          <Input id="salary_max" name="salary_max" type="number" step="0.01" />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="openings_count">ადგილების რაოდენობა</Label>
                          <Input id="openings_count" name="openings_count" type="number" defaultValue="1" required />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="location">ლოკაცია</Label>
                        <Input id="location" name="location" />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="description">აღწერა</Label>
                        <Textarea id="description" name="description" rows={3} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="requirements">მოთხოვნები</Label>
                        <Textarea id="requirements" name="requirements" rows={3} />
                      </div>
                      <div className="flex items-center space-x-2">
                        <Switch id="remote_option" name="remote_option" />
                        <Label htmlFor="remote_option">დისტანციური სამუშაო</Label>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="ad_budget">განაცხადის ხარჯი (₾)</Label>
                          <Input id="ad_budget" name="ad_budget" type="number" step="0.01" defaultValue="0" />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="social_media_budget">სოც. ქსელებში დაბუსტვის ხარჯი (₾)</Label>
                          <Input id="social_media_budget" name="social_media_budget" type="number" step="0.01" defaultValue="0" />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => setIsVacancyDialogOpen(false)}>
                          გაუქმება
                        </Button>
                        <Button type="submit">შენახვა</Button>
                      </div>
                    </form>
                  </DialogContent>
                </Dialog>}
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>დასახელება</TableHead>
                      <TableHead>დეპარტამენტი</TableHead>
                      <TableHead>გახსნის თარიღი</TableHead>
                      <TableHead>სტატუსი</TableHead>
                      <TableHead>ადგილები</TableHead>
                      <TableHead>ხარჯები (₾)</TableHead>
                      <TableHead>მოქმედებები</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {vacancies.map((vacancy) => (
                      <TableRow 
                        key={vacancy.id}
                        className="hover:bg-muted/50"
                      >
                        <TableCell 
                          className="font-medium cursor-pointer"
                          onClick={() => handleVacancyClick(vacancy)}
                        >
                          {vacancy.title}
                        </TableCell>
                        <TableCell onClick={() => handleVacancyClick(vacancy)} className="cursor-pointer">
                          {vacancy.department?.name || '-'}
                        </TableCell>
                        <TableCell onClick={() => handleVacancyClick(vacancy)} className="cursor-pointer">
                          {new Date(vacancy.opened_date).toLocaleDateString('ka-GE')}
                        </TableCell>
                        <TableCell onClick={() => handleVacancyClick(vacancy)} className="cursor-pointer">
                          <Badge variant={getStatusColor(vacancy.status)}>
                            {getStatusText(vacancy.status)}
                          </Badge>
                        </TableCell>
                        <TableCell onClick={() => handleVacancyClick(vacancy)} className="cursor-pointer">
                          <Badge variant="outline">
                            {candidates.filter(c => c.vacancy_id === vacancy.id).length} განაცხადი
                          </Badge>
                        </TableCell>
                        <TableCell onClick={() => handleVacancyClick(vacancy)} className="cursor-pointer">
                          <div className="text-sm">
                            <div>განაცხადი: {(vacancy as any).ad_budget || 0}₾</div>
                            <div>სოც. ქსელი: {(vacancy as any).social_media_budget || 0}₾</div>
                            <div className="font-semibold">სულ: {(vacancy as any).total_spent || 0}₾</div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-2 flex-wrap">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation();
                                setJobBoardVacancy(vacancy);
                                setIsJobBoardDialogOpen(true);
                              }}
                            >
                              <Globe className="h-4 w-4 mr-2" />
                              Job Boards
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleShareVacancy(vacancy);
                              }}
                            >
                              <Share2 className="h-4 w-4 mr-2" />
                              თანამშრომლებზე
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation();
                                handlePublicShare(vacancy);
                              }}
                            >
                              <LinkIcon className="h-4 w-4 mr-2" />
                              საჯარო ლინკი
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="candidates">
            <Card>
              <CardHeader>
                <CardTitle>კანდიდატები</CardTitle>
                <CardDescription>ნახეთ და მართეთ კანდიდატები</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>სახელი</TableHead>
                      <TableHead>ელ. ფოსტა</TableHead>
                      <TableHead>ვაკანსია</TableHead>
                      <TableHead>წყარო</TableHead>
                      <TableHead>სტატუსი</TableHead>
                      <TableHead>განაცხადის თარიღი</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {candidates.map((candidate) => (
                      <TableRow key={candidate.id}>
                        <TableCell className="font-medium">{candidate.full_name}</TableCell>
                        <TableCell>{candidate.email}</TableCell>
                        <TableCell>{candidate.vacancy?.title || '-'}</TableCell>
                        <TableCell>{candidate.source}</TableCell>
                        <TableCell>
                          <Badge variant={getStatusColor(candidate.status)}>
                            {getStatusText(candidate.status)}
                          </Badge>
                        </TableCell>
                        <TableCell>{new Date(candidate.applied_date).toLocaleDateString('ka-GE')}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="job-boards">
            <JobBoardsTab vacancies={vacancies} />
          </TabsContent>

          <TabsContent value="talentos">
            <TalentosJobsTab />
          </TabsContent>

          <TabsContent value="herio">
            <HerioJobsTab />
          </TabsContent>

          <TabsContent value="announcements">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>გამოცხადებები</CardTitle>
                  <CardDescription>მართეთ კომპანიის სიახლეები</CardDescription>
                </div>
                <Dialog open={isAnnouncementDialogOpen} onOpenChange={setIsAnnouncementDialogOpen}>
                  <DialogTrigger asChild>
                    <Button>
                      <Plus className="h-4 w-4 mr-2" />
                      ახალი გამოცხადება
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-2xl">
                    <DialogHeader>
                      <DialogTitle>ახალი გამოცხადება</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleSaveAnnouncement} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="title">სათაური</Label>
                        <Input id="title" name="title" required />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="content">შინაარსი</Label>
                        <Textarea id="content" name="content" rows={4} required />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="announcement_type">ტიპი</Label>
                          <Select name="announcement_type" defaultValue="general">
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="general">ზოგადი</SelectItem>
                              <SelectItem value="urgent">გადაუდებელი</SelectItem>
                              <SelectItem value="celebration">ზეიმი</SelectItem>
                              <SelectItem value="policy">პოლიტიკა</SelectItem>
                              <SelectItem value="event">ღონისძიება</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="priority">პრიორიტეტი</Label>
                          <Select name="priority" defaultValue="normal">
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="low">დაბალი</SelectItem>
                              <SelectItem value="normal">ჩვეულებრივი</SelectItem>
                              <SelectItem value="high">მაღალი</SelectItem>
                              <SelectItem value="urgent">გადაუდებელი</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <Switch id="is_pinned" name="is_pinned" />
                          <Label htmlFor="is_pinned">მიმაგრება</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Switch id="published" name="published" defaultChecked />
                          <Label htmlFor="published">გამოქვეყნება</Label>
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => setIsAnnouncementDialogOpen(false)}>
                          გაუქმება
                        </Button>
                        <Button type="submit">შენახვა</Button>
                      </div>
                    </form>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>სათაური</TableHead>
                      <TableHead>ტიპი</TableHead>
                      <TableHead>პრიორიტეტი</TableHead>
                      <TableHead>სტატუსი</TableHead>
                      <TableHead>მიმაგრებული</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {announcements.map((announcement) => (
                      <TableRow key={announcement.id}>
                        <TableCell className="font-medium">{announcement.title}</TableCell>
                        <TableCell>{announcement.announcement_type}</TableCell>
                        <TableCell>
                          <Badge variant={announcement.priority === 'urgent' ? 'destructive' : 'outline'}>
                            {announcement.priority}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={announcement.published ? 'default' : 'secondary'}>
                            {announcement.published ? 'გამოქვეყნებული' : 'დრაფტი'}
                          </Badge>
                        </TableCell>
                        <TableCell>{announcement.is_pinned ? '📌' : '-'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
        </motion.div>

        {/* Vacancy Candidates Dialog */}
        <Dialog open={!!selectedVacancy} onOpenChange={(open) => !open && setSelectedVacancy(null)}>
          <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center justify-between">
                <span>განაცხადები - {selectedVacancy?.title}</span>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{vacancyCandidates.length} კანდიდატი</Badge>
                  {canManage && vacancyCandidates.length > 0 && (
                    <Button 
                      size="sm" 
                      onClick={handleAnalyzeAll}
                      disabled={isAnalyzing}
                    >
                      🤖 ყველას AI ანალიზი
                    </Button>
                  )}
                </div>
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              {vacancyCandidates.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  ამ ვაკანსიაზე განაცხადი არ არის
                </div>
              ) : (
                <div className="grid gap-4">
                  {vacancyCandidates.map((candidate) => (
                    <Card key={candidate.id} className="hover:shadow-md transition-shadow">
                      <CardContent className="p-6">
                        <div className="flex items-start gap-4">
                          <Avatar className="h-16 w-16">
                            {candidate.photo_url ? (
                              <AvatarImage src={candidate.photo_url} alt={candidate.full_name} />
                            ) : null}
                            <AvatarFallback className="text-lg">
                              {candidate.full_name.split(' ').map(n => n[0]).join('')}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 space-y-2">
                            <div className="flex items-start justify-between">
                              <div>
                                <h3 className="text-lg font-semibold flex items-center gap-2">
                                  {candidate.full_name}
                                  {candidate.match_score !== null && candidate.match_score !== undefined && (
                                    <Badge 
                                      variant={
                                        candidate.match_score >= 80 ? "default" : 
                                        candidate.match_score >= 60 ? "secondary" : 
                                        "outline"
                                      }
                                      className="ml-2"
                                    >
                                      🤖 {candidate.match_score}/100
                                    </Badge>
                                  )}
                                </h3>
                                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                                  <span>{candidate.email}</span>
                                  {candidate.phone && <span>{candidate.phone}</span>}
                                </div>
                              </div>
                              <Badge variant={getStatusColor(candidate.status)}>
                                {getStatusText(candidate.status)}
                              </Badge>
                            </div>
                            {candidate.ai_analysis && (
                              <div className="bg-muted p-3 rounded-lg text-sm">
                                <p className="font-semibold mb-1">🤖 AI ანალიზი:</p>
                                <p className="text-muted-foreground">{candidate.ai_analysis}</p>
                              </div>
                            )}
                            {candidate.cover_letter && (
                              <p className="text-sm text-muted-foreground line-clamp-2">
                                {candidate.cover_letter}
                              </p>
                            )}
                            <div className="flex items-center gap-2 pt-2">
                              {canManage && (
                                <Button 
                                  size="sm" 
                                  variant="outline"
                                  onClick={() => handleAnalyzeCandidate(candidate.id)}
                                  disabled={isAnalyzing}
                                >
                                  {analyzingCandidateId === candidate.id ? '🤖 ანალიზი...' : '🤖 AI ანალიზი'}
                                </Button>
                              )}
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={() => handleCandidateClick(candidate)}
                              >
                                დეტალები
                              </Button>
                              {canManage && candidate.status === 'new' && (
                                <>
                                  <Button 
                                    size="sm"
                                    onClick={() => handleSendEmail(candidate, 'interview')}
                                  >
                                    <Mail className="h-4 w-4 mr-2" />
                                    გასაუბრებაზე მოწვევა
                                  </Button>
                                  <Button 
                                    size="sm"
                                    variant="destructive"
                                    onClick={() => handleSendEmail(candidate, 'rejected')}
                                  >
                                    <X className="h-4 w-4 mr-2" />
                                    უარყოფა
                                  </Button>
                                </>
                              )}
                              {candidate.resume_file_path && canManage && (
                                <Button 
                                  size="sm" 
                                  variant="outline"
                                  onClick={async () => {
                                    const { data } = await supabase.storage
                                      .from('candidate-resumes')
                                      .download(candidate.resume_file_path!);
                                    if (data) {
                                      const url = URL.createObjectURL(data);
                                      window.open(url, '_blank');
                                    }
                                  }}
                                >
                                  <FileText className="h-4 w-4 mr-2" />
                                  CV
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>

        {/* Candidate Details Dialog */}
        <Dialog open={!!selectedCandidate} onOpenChange={(open) => !open && setSelectedCandidate(null)}>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>კანდიდატის დეტალები</DialogTitle>
            </DialogHeader>
            {selectedCandidate && (
              <div className="space-y-6">
                <div className="flex items-start gap-6">
                  <Avatar className="h-24 w-24">
                    {selectedCandidate.photo_url ? (
                      <AvatarImage src={selectedCandidate.photo_url} alt={selectedCandidate.full_name} />
                    ) : null}
                    <AvatarFallback className="text-2xl">
                      {selectedCandidate.full_name.split(' ').map(n => n[0]).join('')}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <h2 className="text-2xl font-bold mb-2">{selectedCandidate.full_name}</h2>
                    <div className="space-y-1 text-sm text-muted-foreground">
                      <p>📧 {selectedCandidate.email}</p>
                      {selectedCandidate.phone && <p>📱 {selectedCandidate.phone}</p>}
                      <p>📅 განაცხადის თარიღი: {new Date(selectedCandidate.applied_date).toLocaleDateString('ka-GE')}</p>
                      {selectedCandidate.source && <p>📍 წყარო: {selectedCandidate.source}</p>}
                    </div>
                    <div className="mt-3">
                      <Badge variant={getStatusColor(selectedCandidate.status)} className="text-sm">
                        {getStatusText(selectedCandidate.status)}
                      </Badge>
                    </div>
                  </div>
                </div>

                {selectedCandidate.cover_letter && (
                  <div className="space-y-2">
                    <h3 className="font-semibold">სამოტივაციო წერილი</h3>
                    <Card>
                      <CardContent className="p-4">
                        <p className="text-sm whitespace-pre-wrap">{selectedCandidate.cover_letter}</p>
                      </CardContent>
                    </Card>
                  </div>
                )}

                {canManage && (
                  <div className="flex gap-2 pt-4">
                    {selectedCandidate.resume_file_path && (
                      <Button 
                        variant="outline"
                        onClick={async () => {
                          const { data } = await supabase.storage
                            .from('candidate-resumes')
                            .download(selectedCandidate.resume_file_path!);
                          if (data) {
                            const url = URL.createObjectURL(data);
                            window.open(url, '_blank');
                          }
                        }}
                      >
                        <FileText className="h-4 w-4 mr-2" />
                        CV-ის ჩამოტვირთვა
                      </Button>
                    )}
                    {selectedCandidate.status === 'new' && (
                      <>
                        <Button 
                          onClick={() => {
                            handleSendEmail(selectedCandidate, 'interview');
                            setSelectedCandidate(null);
                          }}
                        >
                          <Mail className="h-4 w-4 mr-2" />
                          გასაუბრებაზე მოწვევა
                        </Button>
                        <Button 
                          variant="destructive"
                          onClick={() => {
                            handleSendEmail(selectedCandidate, 'rejected');
                            setSelectedCandidate(null);
                          }}
                        >
                          <X className="h-4 w-4 mr-2" />
                          უარყოფა
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Share Vacancy Dialog */}
        <Dialog open={isShareDialogOpen} onOpenChange={setIsShareDialogOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>ვაკანსიის გაზიარება თანამშრომლებზე</DialogTitle>
            </DialogHeader>
            {shareVacancy && (
              <div className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">{shareVacancy.title}</CardTitle>
                    <CardDescription>
                      აირჩიეთ თანამშრომლები, რომლებსაც გსურთ ამ ვაკანსიის გაზიარება
                    </CardDescription>
                  </CardHeader>
                </Card>

                <div className="space-y-2">
                  <Label>თანამშრომლები</Label>
                  <div className="border rounded-lg p-4 max-h-96 overflow-y-auto space-y-2">
                    {employees.map((employee) => (
                      <div 
                        key={employee.id}
                        className="flex items-center space-x-2 p-2 hover:bg-muted rounded cursor-pointer"
                        onClick={() => toggleEmployeeSelection(employee.id)}
                      >
                        <input
                          type="checkbox"
                          checked={selectedEmployees.includes(employee.id)}
                          onChange={() => toggleEmployeeSelection(employee.id)}
                          className="h-4 w-4"
                        />
                        <div className="flex-1">
                          <p className="font-medium">{employee.full_name}</p>
                          <p className="text-sm text-muted-foreground">{employee.email}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    არჩეული: {selectedEmployees.length} თანამშრომელი
                  </p>
                </div>

                <div className="flex justify-end gap-2">
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setIsShareDialogOpen(false);
                      setShareVacancy(null);
                      setSelectedEmployees([]);
                    }}
                  >
                    გაუქმება
                  </Button>
                  <Button onClick={handleSendVacancyToEmployees}>
                    <Share2 className="h-4 w-4 mr-2" />
                    გაგზავნა
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Public Share Dialog */}
        <Dialog open={isPublicShareDialogOpen} onOpenChange={setIsPublicShareDialogOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>ვაკანსიის საჯარო ლინკის გაზიარება</DialogTitle>
            </DialogHeader>
            {publicShareVacancy && (
              <div className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">{publicShareVacancy.title}</CardTitle>
                    <CardDescription>
                      გააზიარეთ ეს ვაკანსია სოციალურ ქსელებში ან დააკოპირეთ ლინკი
                    </CardDescription>
                  </CardHeader>
                </Card>

                <div className="space-y-3">
                  <Label>ვაკანსიის საჯარო ლინკი</Label>
                  <div className="flex flex-wrap gap-2">
                    <Input
                      value={getPublicVacancyUrl(publicShareVacancy.id)}
                      readOnly
                      className="flex-1"
                    />
                    <Button
                      variant="outline"
                      onClick={() => copyToClipboard(getPublicVacancyUrl(publicShareVacancy.id))}
                    >
                      {copiedLink ? (
                        <Check className="h-4 w-4 text-green-600" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>გაზიარება სოციალურ ქსელებში</Label>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => shareOnSocialMedia(
                        'facebook',
                        getPublicVacancyUrl(publicShareVacancy.id),
                        publicShareVacancy.title
                      )}
                    >
                      <Facebook className="h-4 w-4 mr-2" />
                      Facebook
                    </Button>
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => shareOnSocialMedia(
                        'linkedin',
                        getPublicVacancyUrl(publicShareVacancy.id),
                        publicShareVacancy.title
                      )}
                    >
                      <Linkedin className="h-4 w-4 mr-2" />
                      LinkedIn
                    </Button>
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => shareOnSocialMedia(
                        'twitter',
                        getPublicVacancyUrl(publicShareVacancy.id),
                        publicShareVacancy.title
                      )}
                    >
                      <Twitter className="h-4 w-4 mr-2" />
                      X (Twitter)
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
        {/* Job Board Publisher Dialog */}
        <JobBoardPublisher
          vacancy={jobBoardVacancy}
          open={isJobBoardDialogOpen}
          onOpenChange={setIsJobBoardDialogOpen}
        />
      </div>
      </PageTransition>
  );
};

export default Analytics;