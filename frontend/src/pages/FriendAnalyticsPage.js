import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Target, Flame, TrendingUp, BarChart3 } from "lucide-react";
import { API } from "@/App";
import axios from "axios";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import Navbar from "@/components/Navbar";

export default function FriendAnalyticsPage() {
  const navigate = useNavigate();
  const { friendId } = useParams();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [friendData, setFriendData] = useState(null);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const response = await axios.get(`${API}/auth/me`, { withCredentials: true });
        setUser(response.data);
        fetchFriendAnalytics();
      } catch (error) {
        navigate('/login');
      }
    };

    checkAuth();
  }, [navigate, friendId]);

  const fetchFriendAnalytics = async () => {
    try {
      const response = await axios.get(`${API}/stats/friend/${friendId}`, { withCredentials: true });
      setFriendData(response.data);
      setLoading(false);
    } catch (error) {
      toast.error('Failed to fetch friend analytics');
      navigate('/friends');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-indigo-600 border-t-transparent"></div>
      </div>
    );
  }

  if (!friendData) return null;

  const totalCompletions = friendData.activity_breakdown.reduce((sum, item) => sum + item.count, 0);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar user={user} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <Button
            onClick={() => navigate('/friends')}
            variant="ghost"
            className="mb-4 rounded-full"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Back to Friends
          </Button>

          <div className="flex items-center gap-4">
            <Avatar className="w-20 h-20 border-4 border-indigo-200">
              <AvatarImage src={friendData.user.picture} alt={friendData.user.name} />
              <AvatarFallback className="bg-gradient-to-r from-indigo-600 to-pink-600 text-white font-bold text-2xl">
                {friendData.user.name.charAt(0)}
              </AvatarFallback>
            </Avatar>
            <div>
              <h1 className="text-4xl font-bold font-outfit text-slate-900">{friendData.user.name}'s Analytics</h1>
              <p className="text-lg text-slate-600">Track your friend's progress and achievements</p>
            </div>
          </div>
        </motion.div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card className="border-2 border-indigo-200 hover:shadow-lg transition-shadow">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold text-slate-500 uppercase tracking-wide flex items-center gap-2">
                  <BarChart3 className="w-4 h-4" />
                  Total Activities
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold font-outfit text-indigo-600">
                  {friendData.stats.total_activities}
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Card className="border-2 border-green-200 hover:shadow-lg transition-shadow">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold text-slate-500 uppercase tracking-wide flex items-center gap-2">
                  <Target className="w-4 h-4" />
                  Today's Progress
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold font-outfit text-green-600">
                  {friendData.stats.completion_rate}%
                </div>
                <p className="text-sm text-slate-500 mt-1">
                  {friendData.stats.completed_today}/{friendData.stats.total_activities} done
                </p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <Card className="border-2 border-orange-200 hover:shadow-lg transition-shadow">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold text-slate-500 uppercase tracking-wide flex items-center gap-2">
                  <Flame className="w-4 h-4" />
                  Current Streak
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold font-outfit bg-gradient-to-r from-orange-400 to-rose-400 bg-clip-text text-transparent">
                  {friendData.stats.current_streak}
                </div>
                <p className="text-sm text-slate-500 mt-1">days in a row</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            <Card className="border-2 border-pink-200 hover:shadow-lg transition-shadow">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold text-slate-500 uppercase tracking-wide flex items-center gap-2">
                  <TrendingUp className="w-4 h-4" />
                  Total Completions
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold font-outfit text-pink-600">
                  {totalCompletions}
                </div>
                <p className="text-sm text-slate-500 mt-1">last 30 days</p>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="text-xl font-bold font-outfit">Last 7 Days Performance</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={friendData.weekly_data}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" stroke="#64748b" />
                    <YAxis stroke="#64748b" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'white',
                        border: '2px solid #e2e8f0',
                        borderRadius: '12px',
                        padding: '12px'
                      }}
                    />
                    <Legend />
                    <Bar dataKey="completed" fill="#6366F1" name="Completed" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="text-xl font-bold font-outfit">Activity Breakdown</CardTitle>
              </CardHeader>
              <CardContent>
                {friendData.activity_breakdown.length > 0 ? (
                  <div className="space-y-4">
                    {friendData.activity_breakdown.map((activity, index) => {
                      const percentage = totalCompletions > 0 ? (activity.count / totalCompletions * 100) : 0;
                      return (
                        <div key={index} className="space-y-2">
                          <div className="flex justify-between items-center">
                            <span className="font-semibold text-slate-900">{activity.name}</span>
                            <span className="text-sm text-slate-600">{activity.count} times</span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{
                                width: `${percentage}%`,
                                backgroundColor: activity.color
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-slate-500 text-center py-8">No activity data available</p>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
