'use client';
// app/(dashboard)/dashboard/groups/[groupId]/members/page.js
import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useDispatch, useSelector } from 'react-redux';
import { fetchGroupById } from '@/store/slices/groupSlice';
import api from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { Card, CardContent } from '@/components/ui/Card';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { toast } from '@/components/ui/Toaster';
import { formatDate } from '@/lib/utils';
import { UserPlus, Shield, ShieldAlert, Trash2, Mail } from 'lucide-react';

const ROLE_LABELS = {
  OWNER: 'Group Owner',
  ADMIN: 'Admin',
  MEMBER: 'Member',
  VIEWER: 'Viewer (Read-only)',
};

export default function MembersPage() {
  const { groupId } = useParams();
  const dispatch = useDispatch();
  const { current: group } = useSelector((s) => s.groups);
  const { user: currentUser } = useSelector((s) => s.auth);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('MEMBER');
  const [isInviting, setIsInviting] = useState(false);
  const [updatingUser, setUpdatingUser] = useState(null);

  const myRole = group?.myRole || 'MEMBER';
  const isAdminOrOwner = myRole === 'OWNER' || myRole === 'ADMIN';

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!inviteEmail.trim()) {
      toast.error('Email is required');
      return;
    }
    setIsInviting(true);
    try {
      await api.post(`/groups/${groupId}/invite`, {
        email: inviteEmail.trim(),
        role: inviteRole,
      });
      toast.success('Invitation email sent!');
      setInviteEmail('');
      setInviteRole('MEMBER');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send invitation');
    } finally {
      setIsInviting(false);
    }
  };

  const handleRoleChange = async (targetUserId, newRole) => {
    setUpdatingUser(targetUserId);
    try {
      await api.patch(`/groups/${groupId}/members/${targetUserId}/role`, { role: newRole });
      toast.success('Member role updated');
      // Reload group data to sync UI
      dispatch(fetchGroupById(groupId));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update role');
    } finally {
      setUpdatingUser(null);
    }
  };

  const handleRemoveMember = async (targetUserId, name) => {
    if (!confirm(`Are you sure you want to remove ${name} from the group?`)) return;
    setUpdatingUser(targetUserId);
    try {
      await api.delete(`/groups/${groupId}/members/${targetUserId}`);
      toast.success('Member removed successfully');
      dispatch(fetchGroupById(groupId));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove member');
    } finally {
      setUpdatingUser(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Invite Member Panel */}
      <div className="lg:col-span-1 space-y-4">
        <Card className="border border-border/80 shadow-md bg-card/60 rounded-2xl overflow-hidden backdrop-blur-sm">
          <div className="p-5 border-b border-border/40 bg-gradient-to-r from-primary/5 to-purple-500/5">
            <h3 className="font-bold flex items-center gap-2 text-foreground">
              <UserPlus className="w-5 h-5 text-primary" /> Invite Member
            </h3>
            <p className="text-xs text-muted-foreground mt-1">
              Invite a new user to join this group. They will receive an email invitation to accept.
            </p>
          </div>
          <CardContent className="p-5">
            {isAdminOrOwner ? (
              <form onSubmit={handleInvite} className="space-y-4">
                <Input
                  label="Email Address"
                  type="email"
                  placeholder="friend@email.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  required
                />
                <Select
                  label="Group Role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                >
                  <option value="MEMBER">Member (Read/Write)</option>
                  <option value="ADMIN">Admin (Manage Members/Settings)</option>
                  <option value="VIEWER">Viewer (Read-only)</option>
                </Select>
                <Button type="submit" isLoading={isInviting} className="w-full">
                  Send Invitation
                </Button>
              </form>
            ) : (
              <div className="text-center py-6 text-muted-foreground text-sm space-y-2">
                <ShieldAlert className="w-8 h-8 text-amber-500 mx-auto" />
                <p>Only group admins or owners can invite new members.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Members List Panel */}
      <div className="lg:col-span-2">
        <Card className="border border-border/80 shadow-md bg-card/60 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-border/40 flex items-center justify-between">
            <h3 className="font-bold text-foreground">Group Members</h3>
            <span className="text-xs font-semibold px-2 py-1 bg-muted rounded-lg text-muted-foreground border border-border/40">
              {group?.members?.length || 0} Total
            </span>
          </div>
          <CardContent className="p-0 divide-y divide-border/60">
            {group?.members?.map((member) => {
              const isMe = member.userId === currentUser?.id;
              const isOwner = member.role === 'OWNER';
              const canManage = isAdminOrOwner && !isOwner && !isMe;

              return (
                <div key={member.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={member.user?.name} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate text-foreground flex items-center gap-1.5">
                        {member.user?.name}
                        {isMe && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 bg-primary/10 border border-primary/20 text-primary rounded-md">
                            You
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">{member.user?.email}</p>
                      <p className="text-[10px] text-muted-foreground/80 mt-0.5">
                        Joined: {formatDate(member.joinedAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3">
                    {/* Role selector / Display */}
                    {canManage && group.myRole === 'OWNER' ? (
                      /* Only Owner can change role to/from ADMIN, and Admin can only manage standard members */
                      <Select
                        value={member.role}
                        onChange={(e) => handleRoleChange(member.userId, e.target.value)}
                        disabled={updatingUser === member.userId}
                        className="text-xs py-1.5 h-8 w-32"
                      >
                        <option value="MEMBER">Member</option>
                        <option value="ADMIN">Admin</option>
                        <option value="VIEWER">Viewer</option>
                      </Select>
                    ) : canManage && group.myRole === 'ADMIN' && member.role !== 'ADMIN' ? (
                      <Select
                        value={member.role}
                        onChange={(e) => handleRoleChange(member.userId, e.target.value)}
                        disabled={updatingUser === member.userId}
                        className="text-xs py-1.5 h-8 w-32"
                      >
                        <option value="MEMBER">Member</option>
                        <option value="VIEWER">Viewer</option>
                      </Select>
                    ) : (
                      <span className="text-xs font-semibold px-2.5 py-1 bg-muted border border-border/40 rounded-lg text-foreground/80 flex items-center gap-1">
                        {member.role === 'OWNER' && <Shield className="w-3.5 h-3.5 text-amber-500" />}
                        {ROLE_LABELS[member.role] || member.role}
                      </span>
                    )}

                    {/* Remove Member Button */}
                    {canManage && (
                      <Button
                        onClick={() => handleRemoveMember(member.userId, member.user?.name)}
                        disabled={updatingUser === member.userId}
                        variant="ghost"
                        size="xs"
                        className="text-red-400 hover:text-red-300 hover:bg-red-500/10 h-8 w-8 p-0"
                        title="Remove member"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
