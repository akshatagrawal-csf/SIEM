import { useState, useEffect, useCallback } from "react";
import { Users, UserPlus, ShieldCheck, AlertTriangle, CheckCircle2 } from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { api } from "@/api/axios";

interface OrgUser {
  id: number;
  username: string;
  role: "admin" | "manager" | "analyst" | "viewer";
}

const ROLE_OPTIONS: Array<OrgUser["role"]> = ["admin", "manager", "analyst", "viewer"];

export function UserManagementPanel() {
  const currentUser = useAuthStore((state) => state.user);
  const isAdmin = (currentUser?.role || "").toLowerCase() === "admin";

  const [users, setUsers] = useState<OrgUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<OrgUser["role"]>("analyst");
  const [creating, setCreating] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const fetchUsers = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<OrgUser[]>("/api/auth/users");
      setUsers(res.data);
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Failed to load organization users.");
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  if (!isAdmin) {
    return null;
  }

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setCreating(true);
    try {
      await api.post("/api/auth/users", {
        username: newUsername.trim(),
        password: newPassword,
        role: newRole,
      });
      setSuccess(`Created user '${newUsername.trim()}' with role '${newRole}'.`);
      setNewUsername("");
      setNewPassword("");
      setNewRole("analyst");
      await fetchUsers();
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Failed to create user.");
    } finally {
      setCreating(false);
    }
  };

  const handleRoleChange = async (userId: number, role: OrgUser["role"]) => {
    setError(null);
    setSuccess(null);
    setUpdatingId(userId);
    try {
      const res = await api.patch<OrgUser>(`/api/auth/users/${userId}/role`, { role });
      setUsers((prev) => prev.map((u) => (u.id === userId ? res.data : u)));
      setSuccess(`Updated '${res.data.username}' role to '${res.data.role}'.`);
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Failed to update user role.");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="bg-[#030303] border border-zinc-900 p-6 flex flex-col relative">
      <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-zinc-600 pointer-events-none" />

      <div className="flex items-center justify-between border-b border-zinc-900 pb-4 mb-6">
        <span className="text-[10px] uppercase tracking-[0.2em] text-[#f4f4f5] flex items-center gap-2">
          <Users className="w-3.5 h-3.5 text-[#06b6d4]" /> Organization User & Role Management
        </span>
        <span className="text-[9px] text-emerald-400 uppercase tracking-widest flex items-center gap-1">
          <ShieldCheck className="w-3 h-3" /> Admin Control
        </span>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="mb-4 p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Create Organization User Form */}
      <form onSubmit={handleCreateUser} className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-6 bg-[#050505] border border-zinc-900 p-4">
        <input
          type="text"
          required
          minLength={3}
          placeholder="Username (e.g. soc.analyst)"
          value={newUsername}
          onChange={(e) => setNewUsername(e.target.value)}
          className="bg-black border border-zinc-800 focus:border-[#06b6d4] outline-none px-3 py-2 text-xs text-[#f4f4f5]"
        />
        <input
          type="password"
          required
          minLength={6}
          placeholder="Temporary password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className="bg-black border border-zinc-800 focus:border-[#06b6d4] outline-none px-3 py-2 text-xs text-[#f4f4f5]"
        />
        <select
          value={newRole}
          onChange={(e) => setNewRole(e.target.value as OrgUser["role"])}
          className="bg-black border border-zinc-800 focus:border-[#06b6d4] outline-none px-3 py-2 text-xs text-[#f4f4f5] uppercase"
        >
          {ROLE_OPTIONS.map((r) => (
            <option key={r} value={r} className="bg-[#050505]">
              {r.toUpperCase()}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={creating}
          className="bg-[#f4f4f5] hover:bg-white text-black font-semibold text-xs uppercase tracking-wider px-4 py-2 flex items-center justify-center gap-2 disabled:opacity-50 transition-colors"
        >
          <UserPlus className="w-3.5 h-3.5" />
          {creating ? "Provisioning..." : "Add Member"}
        </button>
      </form>

      {/* Organization Members Table */}
      <div className="border border-zinc-900 bg-[#050505] divide-y divide-zinc-900">
        {loading ? (
          <div className="p-4 text-xs text-zinc-500 uppercase tracking-widest">Loading organization members...</div>
        ) : users.length === 0 ? (
          <div className="p-4 text-xs text-zinc-500 uppercase tracking-widest">No users found in organization.</div>
        ) : (
          users.map((orgUser) => (
            <div key={orgUser.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="text-xs text-[#f4f4f5] font-medium">{orgUser.username}</span>
                {orgUser.username === currentUser?.username && (
                  <span className="text-[9px] uppercase tracking-widest px-2 py-0.5 border border-cyan-500/30 text-cyan-400">
                    YOU
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[10px] text-zinc-500 uppercase tracking-wider">Role:</span>
                <select
                  value={orgUser.role}
                  disabled={updatingId === orgUser.id}
                  onChange={(e) => handleRoleChange(orgUser.id, e.target.value as OrgUser["role"])}
                  className="bg-black border border-zinc-800 focus:border-[#06b6d4] outline-none px-2.5 py-1 text-[11px] text-[#f4f4f5] uppercase disabled:opacity-50"
                >
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r} className="bg-[#050505]">
                      {r.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
