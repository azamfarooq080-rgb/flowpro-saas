"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, UserPlus, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import type { CompanyRole } from "@/lib/permissions/rbac";

export interface TeamMemberItem {
  id: string;
  userId: string;
  name: string;
  email: string;
  emailVerified: boolean;
  role: CompanyRole;
  title: string | null;
  createdAt: string;
}

export function TeamClient({
  initialMembers,
  currentUserId,
  currentRole,
}: {
  initialMembers: TeamMemberItem[];
  currentUserId: string;
  currentRole: CompanyRole;
}) {
  const router = useRouter();
  const [members, setMembers] = React.useState<TeamMemberItem[]>(initialMembers);
  const [inviteOpen, setInviteOpen] = React.useState(false);
  const [form, setForm] = React.useState({
    name: "",
    email: "",
    role: "employee" as "admin" | "manager" | "employee",
    title: "",
    temporaryPassword: "",
  });
  const [notice, setNotice] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const canManage = currentRole === "owner" || currentRole === "admin";

  async function refreshTeam() {
    const res = await fetch("/api/team");
    if (res.ok) {
      const json = await res.json();
      setMembers(json.members || []);
    }
    router.refresh();
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    const res = await fetch("/api/team", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (!res.ok) {
      setNotice({ type: "error", text: json.error || "Unable to add member." });
      return;
    }
    setInviteOpen(false);
    setForm({ name: "", email: "", role: "employee", title: "", temporaryPassword: "" });
    setNotice({ type: "success", text: "Team member added to workspace." });
    await refreshTeam();
  }

  async function handleRoleChange(memberId: string, role: CompanyRole) {
    setNotice(null);
    const res = await fetch(`/api/team/${memberId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    const json = await res.json();
    if (!res.ok) {
      setNotice({ type: "error", text: json.error || "Failed to update role." });
      return;
    }
    setNotice({ type: "success", text: "Member role updated." });
    await refreshTeam();
  }

  async function handleRemove(memberId: string, name: string) {
    if (!confirm(`Remove ${name} from this company workspace?`)) return;
    const res = await fetch(`/api/team/${memberId}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) {
      setNotice({ type: "error", text: json.error || "Failed to remove member." });
      return;
    }
    setNotice({ type: "success", text: `${name} removed.` });
    await refreshTeam();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[1.1px] text-[#3568e8]">
            Access Control
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-[#17243b]">
            Team Management & RBAC
          </h1>
          <p className="mt-1 text-sm text-[#758198]">
            Manage company members and enforce Owner, Admin, Manager, and Employee server permissions.
          </p>
        </div>
        {canManage ? (
          <Button onClick={() => setInviteOpen(true)}>
            <UserPlus className="h-4 w-4" />
            Add Team Member
          </Button>
        ) : null}
      </div>

      {notice ? (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            notice.type === "error"
              ? "border-[#fecaca] bg-[#fef2f2] text-[#dc2626]"
              : "border-[#bbf7d0] bg-[#e8f8f1] text-[#12845f]"
          }`}
        >
          {notice.text}
        </div>
      ) : null}

      <Card>
        <CardHeader className="flex-row items-center gap-2 space-y-0">
          <Users className="h-4 w-4 text-[#3568e8]" />
          <CardTitle>Company Members ({members.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#edf0f5] text-[10px] font-semibold uppercase text-[#8993a5]">
                  <th className="py-2.5 pr-3">Name</th>
                  <th className="py-2.5 px-3">Email</th>
                  <th className="py-2.5 px-3">Title</th>
                  <th className="py-2.5 px-3">Verified</th>
                  <th className="py-2.5 px-3">Role</th>
                  {canManage ? <th className="py-2.5 pl-3 text-right">Actions</th> : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f2f6]">
                {members.map((m) => (
                  <tr key={m.id}>
                    <td className="py-3 pr-3 font-bold text-[#17243b]">
                      {m.name}{" "}
                      {m.userId === currentUserId ? (
                        <Badge variant="default">You</Badge>
                      ) : null}
                    </td>
                    <td className="py-3 px-3 text-[#40506b]">{m.email}</td>
                    <td className="py-3 px-3 text-[#758198]">{m.title || "—"}</td>
                    <td className="py-3 px-3">
                      <Badge variant={m.emailVerified ? "success" : "warning"}>
                        {m.emailVerified ? "Verified" : "Unverified"}
                      </Badge>
                    </td>
                    <td className="py-3 px-3">
                      {canManage && m.role !== "owner" ? (
                        <select
                          value={m.role}
                          onChange={(e) =>
                            handleRoleChange(m.id, e.target.value as CompanyRole)
                          }
                          className="h-8 rounded-md border border-[#dfe5ef] bg-white px-2 text-xs capitalize"
                        >
                          <option value="admin">Admin</option>
                          <option value="manager">Manager</option>
                          <option value="employee">Employee</option>
                        </select>
                      ) : (
                        <Badge variant="purple" className="capitalize">
                          {m.role}
                        </Badge>
                      )}
                    </td>
                    {canManage ? (
                      <td className="py-3 pl-3 text-right">
                        {m.role !== "owner" && m.userId !== currentUserId ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleRemove(m.id, m.name)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-[#dc2626]" />
                          </Button>
                        ) : null}
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Add Team Member"
        description="Provision a new member in your company workspace with a specific RBAC role."
      >
        <form onSubmit={handleAddMember} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Full Name</Label>
              <Input
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div>
              <Label>Email Address</Label>
              <Input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Role</Label>
              <select
                value={form.role}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    role: e.target.value as "admin" | "manager" | "employee",
                  }))
                }
                className="flex h-10 w-full rounded-lg border border-[#dfe5ef] bg-white px-3 text-sm"
              >
                <option value="employee">Employee</option>
                <option value="manager">Manager</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div>
              <Label>Job Title (optional)</Label>
              <Input
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Finance Analyst"
              />
            </div>
          </div>
          <div>
            <Label>Initial Password (required for new accounts, min 8 chars)</Label>
            <Input
              type="password"
              minLength={8}
              value={form.temporaryPassword}
              onChange={(e) =>
                setForm((f) => ({ ...f, temporaryPassword: e.target.value }))
              }
              placeholder="Temporary password"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">
              <Plus className="h-4 w-4" />
              Add Member
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
