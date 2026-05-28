import { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Building2, Edit, Plus, Star, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { PageTransition } from "@/components/PageTransition";
import { useBranch, Branch } from "@/contexts/BranchContext";

const emptyForm = {
  name: "",
  name_en: "",
  code: "",
  city: "",
  address: "",
  phone: "",
  email: "",
  timezone: "Asia/Tbilisi",
  currency: "GEL",
  description: "",
  is_active: true,
  is_primary: false,
};

export default function BranchManagement() {
  const { refresh } = useBranch();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editing, setEditing] = useState<Branch | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("branches")
        .select("*")
        .order("is_primary", { ascending: false })
        .order("created_at", { ascending: true });
      if (error) throw error;
      setBranches((data || []) as Branch[]);
    } catch (e: any) {
      toast.error("ფილიალების ჩატვირთვა ვერ მოხერხდა");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setShowDialog(true);
  };

  const openEdit = (b: Branch) => {
    setEditing(b);
    setForm({
      name: b.name,
      name_en: b.name_en || "",
      code: b.code,
      city: b.city || "",
      address: b.address || "",
      phone: b.phone || "",
      email: b.email || "",
      timezone: b.timezone || "Asia/Tbilisi",
      currency: b.currency || "GEL",
      description: b.description || "",
      is_active: b.is_active,
      is_primary: b.is_primary,
    });
    setShowDialog(true);
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.code.trim()) {
      toast.error("შეავსეთ სავალდებულო ველები");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        name_en: form.name_en.trim() || null,
        code: form.code.trim().toUpperCase(),
        city: form.city.trim() || null,
        address: form.address.trim() || null,
        phone: form.phone.trim() || null,
        email: form.email.trim() || null,
        timezone: form.timezone || "Asia/Tbilisi",
        currency: form.currency || "GEL",
        description: form.description.trim() || null,
        is_active: form.is_active,
        is_primary: form.is_primary,
      };

      // If marking primary, unset other primary first
      if (form.is_primary) {
        await supabase
          .from("branches")
          .update({ is_primary: false })
          .neq("id", editing?.id || "00000000-0000-0000-0000-000000000000");
      }

      if (editing) {
        const { error } = await supabase
          .from("branches")
          .update(payload)
          .eq("id", editing.id);
        if (error) throw error;
        toast.success("ფილიალი განახლდა");
      } else {
        const { error } = await supabase.from("branches").insert([payload]);
        if (error) throw error;
        toast.success("ფილიალი დაემატა");
      }
      setShowDialog(false);
      await load();
      await refresh();
    } catch (e: any) {
      toast.error(e.message?.includes("duplicate") ? "ფილიალის კოდ