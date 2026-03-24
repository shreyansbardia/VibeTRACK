import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Plus, Trash2, Target } from "lucide-react";
import { API } from "@/App";
import axios from "axios";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import Navbar from "@/components/Navbar";

const COLORS = [
  { name: 'Indigo', value: '#6366F1' },
  { name: 'Pink', value: '#EC4899' },
  { name: 'Orange', value: '#F59E0B' },
  { name: 'Green', value: '#10B981' },
  { name: 'Purple', value: '#A855F7' },
  { name: 'Red', value: '#EF4444' },
  { name: 'Blue', value: '#3B82F6' },
  { name: 'Teal', value: '#14B8A6' },
];

export default function ActivitiesPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activities, setActivities] = useState([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newActivity, setNewActivity] = useState({ name: '', color: '#6366F1', icon: 'target' });

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const response = await axios.get(`${API}/auth/me`, { withCredentials: true });
        setUser(response.data);
        fetchActivities();
      } catch (error) {
        navigate('/login');
      }
    };

    checkAuth();
  }, [navigate]);

  const fetchActivities = async () => {
    try {
      const response = await axios.get(`${API}/activities`, { withCredentials: true });
      setActivities(response.data);
      setLoading(false);
    } catch (error) {
      toast.error('Failed to fetch activities');
      setLoading(false);
    }
  };

  const handleCreateActivity = async () => {
    if (!newActivity.name.trim()) {
      toast.error('Please enter an activity name');
      return;
    }

    try {
      await axios.post(`${API}/activities`, newActivity, { withCredentials: true });
      toast.success('Activity created!');
      setDialogOpen(false);
      setNewActivity({ name: '', color: '#6366F1', icon: 'target' });
      fetchActivities();
    } catch (error) {
      toast.error('Failed to create activity');
    }
  };

  const handleDeleteActivity = async (activityId) => {
    if (!confirm('Are you sure you want to delete this activity? All related logs will be deleted.')) {
      return;
    }

    try {
      await axios.delete(`${API}/activities/${activityId}`, { withCredentials: true });
      toast.success('Activity deleted');
      fetchActivities();
    } catch (error) {
      toast.error('Failed to delete activity');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-indigo-600 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar user={user} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold font-outfit text-slate-900 mb-2">My Activities</h1>
            <p className="text-lg text-slate-600">Manage your daily activities</p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button
                data-testid="create-activity-btn"
                className="rounded-full bg-gradient-to-r from-indigo-600 to-pink-600 text-white font-bold hover:scale-105 transition-transform shadow-lg"
              >
                <Plus className="w-5 h-5 mr-2" />
                Add Activity
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle className="text-2xl font-bold font-outfit">Create New Activity</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div>
                  <Label htmlFor="name" className="text-sm font-semibold text-slate-700 mb-2 block">
                    Activity Name
                  </Label>
                  <Input
                    id="name"
                    data-testid="activity-name-input"
                    placeholder="e.g., Morning Run, Read 30 mins"
                    value={newActivity.name}
                    onChange={(e) => setNewActivity({ ...newActivity, name: e.target.value })}
                    className="rounded-2xl border-slate-200 focus:border-indigo-500"
                  />
                </div>
                <div>
                  <Label className="text-sm font-semibold text-slate-700 mb-3 block">Choose Color</Label>
                  <div className="grid grid-cols-4 gap-3">
                    {COLORS.map((color) => (
                      <button
                        key={color.value}
                        data-testid={`color-${color.name.toLowerCase()}`}
                        onClick={() => setNewActivity({ ...newActivity, color: color.value })}
                        className={`w-full h-12 rounded-xl transition-all duration-200 ${
                          newActivity.color === color.value
                            ? 'ring-4 ring-offset-2 ring-slate-400 scale-110'
                            : 'hover:scale-105'
                        }`}
                        style={{ backgroundColor: color.value }}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex gap-3">
                <Button
                  data-testid="cancel-btn"
                  onClick={() => setDialogOpen(false)}
                  variant="outline"
                  className="flex-1 rounded-full border-2 font-bold"
                >
                  Cancel
                </Button>
                <Button
                  data-testid="save-activity-btn"
                  onClick={handleCreateActivity}
                  className="flex-1 rounded-full bg-gradient-to-r from-indigo-600 to-pink-600 text-white font-bold hover:scale-105 transition-transform"
                >
                  Create Activity
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {activities.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-3xl p-12 text-center shadow-sm border border-slate-100"
          >
            <Target className="w-20 h-20 text-slate-300 mx-auto mb-4" />
            <h3 className="text-2xl font-bold font-outfit text-slate-900 mb-2">No activities yet</h3>
            <p className="text-slate-600 mb-6">Start tracking your habits by creating your first activity</p>
            <Button
              data-testid="create-first-activity-btn"
              onClick={() => setDialogOpen(true)}
              className="rounded-full bg-gradient-to-r from-indigo-600 to-pink-600 text-white font-bold hover:scale-105 transition-transform"
            >
              <Plus className="w-5 h-5 mr-2" />
              Create Your First Activity
            </Button>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {activities.map((activity, index) => (
              <motion.div
                key={activity.activity_id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="bg-white rounded-3xl p-6 shadow-sm border-2 hover:shadow-lg transition-all duration-300 group"
                data-testid={`activity-card-${activity.activity_id}`}
                style={{ borderColor: activity.color }}
              >
                <div className="flex items-start justify-between mb-4">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center"
                    style={{ backgroundColor: `${activity.color}20` }}
                  >
                    <Target className="w-6 h-6" style={{ color: activity.color }} />
                  </div>
                  <Button
                    data-testid={`delete-activity-${activity.activity_id}`}
                    onClick={() => handleDeleteActivity(activity.activity_id)}
                    variant="ghost"
                    size="icon"
                    className="rounded-full hover:bg-red-50 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Trash2 className="w-5 h-5" />
                  </Button>
                </div>
                <h3 className="text-xl font-bold font-outfit text-slate-900 mb-2">{activity.name}</h3>
                <p className="text-sm text-slate-500">
                  Created {new Date(activity.created_at).toLocaleDateString()}
                </p>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
