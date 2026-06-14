'use client';
// app/(dashboard)/dashboard/groups/new/page.js
import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { createGroup, fetchGroups } from '@/store/slices/groupSlice';
import api from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { Card, CardContent } from '@/components/ui/Card';
import { toast } from '@/components/ui/Toaster';
import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';

export default function NewGroupPage() {
  const dispatch = useDispatch();
  const router = useRouter();
  const [form, setForm] = useState({
    name: '',
    description: '',
    defaultCurrency: 'INR',
  });
  const [currencies, setCurrencies] = useState([
    { id: 'inr', code: 'INR', symbol: '₹', name: 'Indian Rupee' },
    { id: 'usd', code: 'USD', symbol: '$', name: 'US Dollar' },
    { id: 'eur', code: 'EUR', symbol: '€', name: 'Euro' },
  ]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    // Load supported currencies from backend
    api.get('/currencies')
      .then(({ data }) => {
        if (data?.data) {
          setCurrencies(data.data);
        }
      })
      .catch((err) => {
        console.error('Failed to load currencies:', err);
      });
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Group name is required');
      return;
    }
    setIsLoading(true);

    try {
      const resultAction = await dispatch(createGroup(form));
      if (createGroup.fulfilled.match(resultAction)) {
        toast.success('Group created successfully!');
        // Re-fetch groups to update navigation sidebar
        dispatch(fetchGroups());
        // Redirect to new group overview
        router.push(`/dashboard/dashboard/groups/${resultAction.payload.id}`);
      } else {
        toast.error(resultAction.payload || 'Failed to create group');
      }
    } catch (err) {
      toast.error('Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-6">
      {/* Back button */}
      <div>
        <Link
          href="/dashboard/dashboard"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ChevronLeft className="w-4 h-4" /> Back to Dashboard
        </Link>
      </div>

      <Card className="border border-border/80 shadow-xl overflow-hidden bg-card/50 backdrop-blur-sm">
        <div className="p-6 border-b border-border/60 bg-gradient-to-r from-primary/5 to-purple-500/5">
          <h1 className="text-xl font-bold">Create New Group</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Set up a shared space to track bills, settle up, and chat with members.
          </p>
        </div>

        <CardContent className="p-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            <Input
              label="Group Name"
              placeholder="e.g. Flatmates 4B, Goa Trip 2026"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />

            <Textarea
              label="Description (Optional)"
              placeholder="What is this group for?"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={3}
            />

            <Select
              label="Default Currency"
              value={form.defaultCurrency}
              onChange={(e) => setForm({ ...form, defaultCurrency: e.target.value })}
            >
              {currencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.symbol} {c.code} ({c.name})
                </option>
              ))}
            </Select>

            <div className="pt-2">
              <Button type="submit" isLoading={isLoading} className="w-full">
                Create Group
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
