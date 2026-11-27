import { Fragment, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { Check, Minus, Edit, Trash2, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { ALL_PERMISSIONS, BUILT_IN_ROLES, builtInRoleHas, type BuiltInRole } from '@/lib/rolePermissions';

interface Role { id: string; name: string; description: string | null; created_at: string }

export default function RoleFeatureMatrix({ roles, onEditRole, onDeleteRole }: {
  roles: Role[]; onEditRole: (r: Role) => void; onDeleteRole: (id: string) => void;
}) {
  const [perms, setPerms] = useState<Record<string, Set<string>>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [diffOnly, setDiffOnly] = useState(false);
  const [sysPerms, setSysPerms] = useState<Record<string, Set<string>>>({});

  useEffect(() => {
    supabase.from('system_role_permissions').select('role, permission_key').then(({ data, error }) => {
      if (error) return;
      const m: Record<string, Set<string>> = { employee: new Set(), department_manager: new Set() };
      data?.forEach(p => m[p.role]?.add(p.permission_key));
      setSysPerms(m);
    });
  }, []);

  const isEditableSys = (k: string) => k === 'employee' || k === 'department_manager';
  const sysHas = (k: BuiltInRole, key: string) => isEditableSys(k) && sysPerms[k] ? sysPerms[k].has(key) : builtInRoleHas(k, key);

  const toggleSys = async (role: 'employee' | 'department_manager', key: string) => {
    const has = sysHas(role, key);
    const id = role + key;
    setBusy(id);
    const { error } = has
      ? await supabase.from('system_role_permissions').delete().eq('role', role).eq('permission_key', key)
      : await supabase.from('system_role_permissions').insert({ role, permission_key: key });
    setBusy(null);
    if (error) { toast.error('ცვლილება ვერ შეინახა'); return; }
    setSysPerms(prev => {
      const s = new Set(prev[role]); has ? s.delete(key) : s.add(key);
      return { ...prev, [role]: s };
    });
    toast.success(has ? 'ფუნქცია მოიხსნა' : 'ფუნქცია დაემატა');
  };

  useEffect(() => {
    if (!roles.length) { setPerms({}); return; }
    supabase.from('role_permissions').select('role_id, permission_key').in('role_id', roles.map(r => r.id))
      .then(({ data, error }) => {
        if (error) { toast.error('უფლებების ჩატვირთვა ვერ მოხერხდა'); return; }
        const m: Record<string, Set<string>> = {};
        roles.forEach(r => (m[r.id] = new Set()));
        data?.forEach(p => m[p.role_id]?.add(p.permission_key));
        setPerms(m);
      });
  }, [roles]);

  const toggle = async (roleId: string, key: string) => {
    const has = perms[roleId]?.has(key);
    const id = roleId + key;
    setBusy(id);
    const { error } = has
      ? await supabase.from('role_permissions').delete().eq('role_id', roleId).eq('permission_key', key)
      : await supabase.from('role_permissions').insert({ role_id: roleId, permission_key: key });
    setBusy(null);
    if (error) { toast.error('ცვლილება ვერ შეინახა'); return; }
    setPerms(prev => {
      const s = new Set(prev[roleId]); has ? s.delete(key) : s.add(key);
      return { ...prev, [roleId]: s };
    });
    toast.success(has ? 'ფუნქცია მოიხსნა' : 'ფუნქცია დაემატა');
  };

  const rows = useMemo(() => ALL_PERMISSIONS.filter(p => {
    if (!diffOnly) return true;
    const vals = [...BUILT_IN_ROLES.map(r => sysHas(r.key, p.key)), ...roles.map(r => !!perms[r.id]?.has(p.key))];
    return vals.some(v => v !== vals[0]);
  }), [diffOnly, perms, roles, sysPerms]);
  const categories = Array.from(new Set(rows.map(p => p.category)));

  return (
    <TooltipProvider>
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Switch id="diff-only" checked={diffOnly} onCheckedChange={setDiffOnly} />
            <Label htmlFor="diff-only">მხოლოდ განსხვავებები</Label>
          </div>
          <div className="overflow-auto max-h-[70vh] border rounded-md">
            <table className="text-sm border-collapse min-w-full">
              <thead className="sticky top-0 z-20 bg-card">
                <tr>
                  <th className="sticky left-0 z-30 bg-card text-left p-2 border-b min-w-[220px]">ფუნქცია</th>
                  {BUILT_IN_ROLES.map(r => (
                    <th key={r.key} className="p-2 border-b text-center whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">{!isEditableSys(r.key) && <Lock className="h-3 w-3 text-muted-foreground" />}{r.label}</span>
                    </th>
                  ))}
                  {roles.map(r => (
                    <th key={r.id} className="p-2 border-b text-center whitespace-nowrap">
                      <div>{r.name}</div>
                      <div className="flex justify-center gap-1 mt-1">
                        <Button variant="ghost" size="icon" className="h-6 w-6" aria-label="რედაქტირება" onClick={() => onEditRole(r)}><Edit className="h-3 w-3" /></Button>
                        <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" aria-label="წაშლა" onClick={() => onDeleteRole(r.id)}><Trash2 className="h-3 w-3" /></Button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {categories.map(cat => (
                  <Fragment key={cat}>
                    <tr><td colSpan={1 + BUILT_IN_ROLES.length + roles.length} className="sticky left-0 bg-muted p-2 font-semibold">{cat}</td></tr>
                    {rows.filter(p => p.category === cat).map(p => (
                      <tr key={p.key} className="border-b hover:bg-muted/40">
                        <td className="sticky left-0 z-10 bg-card p-2">{p.label}</td>
                        {BUILT_IN_ROLES.map(r => (
                          <td key={r.key} className="p-2 text-center">
                            {isEditableSys(r.key) ? (
                              <Checkbox aria-label={`${r.label}: ${p.label}`} checked={sysHas(r.key, p.key)}
                                disabled={busy === r.key + p.key} onCheckedChange={() => toggleSys(r.key as 'employee' | 'department_manager', p.key)} />
                            ) : <Tooltip><TooltipTrigger asChild><span className="inline-flex">
                              {builtInRoleHas(r.key, p.key) ? <Check className="h-4 w-4 text-primary" /> : <Minus className="h-4 w-4 text-muted-foreground" />}
                            </span></TooltipTrigger><TooltipContent>სისტემური როლი — არ რედაქტირდება</TooltipContent></Tooltip>}
                          </td>
                        ))}
                        {roles.map(r => (
                          <td key={r.id} className="p-2 text-center">
                            <Checkbox aria-label={`${r.name}: ${p.label}`} checked={!!perms[r.id]?.has(p.key)}
                              disabled={busy === r.id + p.key} onCheckedChange={() => toggle(r.id, p.key)} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
