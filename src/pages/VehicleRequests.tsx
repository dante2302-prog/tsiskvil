import { StatusBadge } from "@/components/ui/status-badge";
import { useState, useEffect } from "react";
import { Plus, Search, Check, X, Car, FileDown } from "lucide-react";
import { exportToExcel } from "@/lib/exportToExcel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useBranchFilter } from "@/hooks/useBranchFilter";
import { Badge } from "@/components/ui/badge";

interface VehicleRequest {
  id: string;
  employee_id: string;
  manager_id: string | null;
  vehicle_type: string;
  start_date: string;
  end_date: string;
  start_time: string | null;
  end_time: string | null;
  destination: string;
  purpose: string | null;
  passengers_count: number;
  status: string;
  created_at: string;
  employees: {
    full_name: string;
    position: string;
  } | null;
}

export default function VehicleRequests() {
  const { user, userRole } = useAuth();
  const [requests, setRequests] = useState<VehicleRequest[]>([]);
  const [managers, setManagers] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const canManage = userRole === 'admin' || userRole === 'hr_manager';
  const activeBranchId = useBranchFilter();

  useEffect(() => {
    fetchRequests();
    fetchManagers();
  }, [activeBranchId]);

  const fetchManagers = async () => {
    let q = supabase
      .from('employees')
      .select('id, full_name, position')
      .eq('status', 'active');
    if (activeBranchId) q = q.eq('branch_id', activeBranchId);
    const { data } = await q;
    setManagers(data || []);
  };

  const fetchRequests = async () => {
    try {
      let q = supabase
        .from('vehicle_requests')
        .select(`
          *,
          employees!vehicle_requests_employee_id_fkey(full_name, position)
        `)
        .order('created_at', { ascending: false });
      if (activeBranchId) q = q.eq('branch_id', activeBranchId);
      const { data, error } = await q;

      if (error) throw error;
      setRequests(data || []);
    } catch (error: any) {
      toast.error('მონაცემების ჩატვირთვა ვერ მოხერხდა');
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    const formData = new FormData(e.currentTarget);

    try {
      const { data: currentEmployee, error: empError } = await supabase
        .from('employees')
        .select('id')
        .eq('email', user?.email)
        .maybeSingle();

      if (empError) throw empError;

      let employeeId = currentEmployee?.id;

      if (!employeeId) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('id', user?.id)
          .maybeSingle();

        const { data: newEmp, error: createEmpErr } = await supabase
          .from('employees')
          .insert([{
            full_name: profile?.full_name || user?.email || 'მომხმარებელი',
            email: user?.email as string,
            position: 'სპეციალისტი',
            hire_date: new Date().toISOString().slice(0, 10),
            status: 'active',
            created_by: user?.id,
          }])
          .select('id')
          .single();

        if (createEmpErr) throw createEmpErr;
        employeeId = newEmp.id;
      }

      const payload = {
        employee_id: employeeId,
        user_id: user?.id,
        manager_id: formData.get('manager_id') as string,
        vehicle_type: formData.get('vehicle_type') as string,
        start_date: formData.get('start_date') as string,
        end_date: formData.get('end_date') as string,
        start_time: formData.get('start_time') as string || null,
        end_time: formData.get('end_time') as string || null,
        destination: formData.get('destination') as string,
        purpose: formData.get('purpose') as string || null,
        passengers_count: parseInt(formData.get('passengers_count') as string) || 1,
        status: 'pending',
      };

      const { error } = await supabase
        .from('vehicle_requests')
        .insert([payload]);

      if (error) throw error;

      toast.success('მოთხოვნა გაიგზავნა');
      setIsDialogOpen(false);
      fetchRequests();
      (e.target as HTMLFormElement).reset();
    } catch (error: any) {
      toast.error(error.message || 'შეცდომა მოხდა');
    } finally {
      setIsLoading(false);
    }
  };

  const handleApprove = async (id: string) => {
    try {
      const { error } = await supabase
        .from('vehicle_requests')
        .update({
          status: 'approved',
          approved_by: user?.id,
          approved_at: new Date().toISOString(),
        })
        .eq('id', id);

      if (error) throw error;
      toast.success('მოთხოვნა დამტკიცებულია');
      fetchRequests();
    } catch (error: any) {
      toast.error('შეცდომა მოხდა');
    }
  };

  const handleReject = async (id: string) => {
    try {
      const { error } = await supabase
        .from('vehicle_requests')
        .update({
          status: 'rejected',
          approved_by: user?.id,
          approved_at: new Date().toISOString(),
        })
        .eq('id', id);

      if (error) throw error;
      toast.success('მოთხოვნა უარყოფილია');
      fetchRequests();
    } catch (error: any) {
      toast.error('შეცდომა მოხდა');
    }
  };

  const filteredRequests = requests.filter((req) =>
    req.employees?.full_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved': return 'bg-green-100 text-green-700';
      case 'rejected': return 'bg-red-100 text-red-700';
      default: return 'bg-yellow-100 text-yellow-700';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'approved': return 'დამტკიცებული';
      case 'rejected': return 'უარყოფილი';
      default: return 'განხილვაში';
    }
  };

  const handleExport = () => {
    const exportData = filteredRequests.map(req => ({
      'თანამშრომელი': req.employees?.full_name || '',
      'პოზიცია': req.employees?.position || '',
      'ტრანსპორტი': req.vehicle_type,
      'დაწყება': new Date(req.start_date).toLocaleDateString('ka-GE'),
      'დასრულება': new Date(req.end_date).toLocaleDateString('ka-GE'),
      'მიმართულება': req.destination,
      'მგზავრები': req.passengers_count,
      'მიზანი': req.purpose || '',
      'სტატუსი': getStatusText(req.status),
    }));

    const success = exportToExcel(exportData, `მანქანის_მოთხოვნები_${new Date().toISOString().split('T')[0]}`, 'მოთხოვნები');
    if (success) {
      toast.success('ექსპორტი წარმატებით განხორციელდა');
    } else {
      toast.error('ექსპორტის შეცდომა');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">მანქანის მოთხოვნები</h1>
          <p className="mt-2 text-muted-foreground">ტრანსპორტის მოთხოვნების მართვა</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleExport} className="gap-2">
            <FileDown className="h-4 w-4" />
            ექსპორტი
          </Button>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                ახალი მოთხოვნა
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>მანქანის მოთხოვნა</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="vehicle_type">ტრანსპორტის ტიპი *</Label>
                  <Select name="vehicle_type" required>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sedan">სედანი</SelectItem>
                      <SelectItem value="suv">ჯიპი</SelectItem>
                      <SelectItem value="van">მიკროავტობუსი</SelectItem>
                      <SelectItem value="truck">სატვირთო</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="manager_id">უფროსი (მენეჯერი) *</Label>
                  <Select name="manager_id" required>
                    <SelectTrigger>
                      <SelectValue placeholder="აირჩიეთ უფროსი" />
                    </SelectTrigger>
                    <SelectContent>
                      {managers.filter(m => m.position?.toLowerCase().includes('მენეჯერი') || m.position?.toLowerCase().includes('manager')).map((manager) => (
                        <SelectItem key={manager.id} value={manager.id}>
                          {manager.full_name} - {manager.position}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="start_date">დაწყების თარიღი *</Label>
                    <Input id="start_date" name="start_date" type="date" required />
                  </div>
                  <div>
                    <Label htmlFor="end_date">დასრულების თარიღი *</Label>
                    <Input id="end_date" name="end_date" type="date" required />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="start_time">დაწყების დრო</Label>
                    <Input id="start_time" name="start_time" type="time" />
                  </div>
                  <div>
                    <Label htmlFor="end_time">დასრულების დრო</Label>
                    <Input id="end_time" name="end_time" type="time" />
                  </div>
                </div>
                <div>
                  <Label htmlFor="destination">მიმართულება *</Label>
                  <Input id="destination" name="destination" required />
                </div>
                <div>
                  <Label htmlFor="passengers_count">მგზავრების რაოდენობა</Label>
                  <Input id="passengers_count" name="passengers_count" type="number" defaultValue="1" min="1" />
                </div>
                <div>
                  <Label htmlFor="purpose">მიზანი</Label>
                  <Textarea id="purpose" name="purpose" placeholder="აღწერეთ მიზანი" />
                </div>
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? 'მიმდინარეობს...' : 'გაგზავნა'}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="ძებნა..."
          className="pl-10"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      <div className="grid gap-4">
        {filteredRequests.map((request) => (
          <Card key={request.id}>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="text-lg">{request.employees?.full_name}</CardTitle>
                  <p className="text-sm text-muted-foreground">{request.employees?.position}</p>
                </div>
                <StatusBadge status={request.status} label={getStatusText(request.status)} />
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-2 text-sm">
                <div className="flex items-center gap-2">
                  <Car className="h-4 w-4 text-muted-foreground" />
                  <span>{request.vehicle_type}</span>
                </div>
                <div>
                  <span className="font-medium">პერიოდი:</span> {new Date(request.start_date).toLocaleDateString('ka-GE')} - {new Date(request.end_date).toLocaleDateString('ka-GE')}
                </div>
                <div>
                  <span className="font-medium">მიმართულება:</span> {request.destination}
                </div>
                {request.purpose && (
                  <div>
                    <span className="font-medium">მიზანი:</span> {request.purpose}
                  </div>
                )}
                <div>
                  <span className="font-medium">მგზავრები:</span> {request.passengers_count}
                </div>
              </div>
              {canManage && request.status === 'pending' && (
                <div className="mt-4 flex gap-2">
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => handleApprove(request.id)}
                  >
                    <Check className="mr-1 h-4 w-4" />
                    დამტკიცება
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    className="flex-1"
                    onClick={() => handleReject(request.id)}
                  >
                    <X className="mr-1 h-4 w-4" />
                    უარყოფა
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredRequests.length === 0 && (
        <div className="flex h-64 items-center justify-center text-muted-foreground">
          მოთხოვნები არ მოიძებნა
        </div>
      )}
    </div>
  );
}
