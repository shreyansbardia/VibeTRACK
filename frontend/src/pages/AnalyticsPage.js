import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { BarChart3, TrendingUp, Calendar as CalendarIcon, Award, Clock } from "lucide-react";
import { API } from "@/App";
import axios from "axios";
import { toast } from "sonner";
import Navbar from "@/components/Navbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const COLORS = ['#6366F1', '#EC4899', '#F59E0B', '#10B981', '#A855F7', '#EF4444', '#3B82F6', '#14B8A6'];

export default function AnalyticsPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activities, setActivities] = useState([]);
  const [weeklyData, setWeeklyData] = useState([]);
  const [monthlyData, setMonthlyData] = useState([]);
  const [activityBreakdown, setActivityBreakdown] = useState([]);
  const [bestDays, setBestDays] = useState([]);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const response = await axios.get(`${API}/auth/me`, { withCredentials: true });
        setUser(response.data);
        fetchAnalytics();
      } catch (error) {
        navigate('/login');
      }
    };
    checkAuth();
  }, [navigate]);

  const fetchAnalytics = async () => {
    try {
      const activitiesRes = await axios.get(`${API}/activities`, { withCredentials: true });
      const activitiesData = activitiesRes.data;
      setActivities(activitiesData);

      // Fetch logs for last 30 days
      const dates = [];
      for (let i = 29; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        dates.push(date.toISOString().split('T')[0]);
      }

      const logsPromises = dates.map(date => 
        axios.get(`${API}/logs/${date}`, { withCredentials: true })
      );
      const logsResults = await Promise.all(logsPromises);

      // Process weekly data (last 7 days)
      const last7Days = dates.slice(-7);
      const weeklyStats = last7Days.map((date, index) => {
        const logs = logsResults[logsResults.length - 7 + index].data;
        const completed = logs.filter(log => log.completed).length;
        const total = activitiesData.length;
        return {
          date: new Date(date).toLocaleDateString('en-US', { weekday: 'short' }),
          fullDate: date,
          completed,
          total,
          percentage: total > 0 ? Math.round((completed / total) * 100) : 0
        };
      });
      setWeeklyData(weeklyStats);

      // Process monthly data (4 weeks)
      const monthlyStats = [];
      for (let week = 0; week < 4; week++) {
        const weekStart = week * 7;
        const weekEnd = weekStart + 7;
        const weekLogs = logsResults.slice(weekStart, weekEnd);
        const totalCompleted = weekLogs.reduce((sum, res) => 
          sum + res.data.filter(log => log.completed).length, 0
        );
        const totalPossible = activitiesData.length * 7;
        monthlyStats.push({
          week: `Week ${week + 1}`,
          completed: totalCompleted,
          total: totalPossible,
          percentage: totalPossible > 0 ? Math.round((totalCompleted / totalPossible) * 100) : 0
        });
      }
      setMonthlyData(monthlyStats);

      // Activity breakdown
      const breakdown = activitiesData.map(activity => {
        const activityLogs = logsResults.flatMap(res => 
          res.data.filter(log => log.activity_id === activity.activity_id && log.completed)
        );
        return {
          name: activity.name,
          count: activityLogs.length,
          color: activity.color
        };
      });
      setActivityBreakdown(breakdown);

      // Best performing days - calculate average completion rate per day of week
      const dayStats = {};
      logsResults.forEach((res, index) => {
        const date = dates[index];
        const dayName = new Date(date).toLocaleDateString('en-US', { weekday: 'long' });
        const completedCount = res.data.filter(log => log.completed).length;
        const totalActivities = activitiesData.length;
        const dayPercentage = totalActivities > 0 ? (completedCount / totalActivities * 100) : 0;
        
        if (!dayStats[dayName]) {
          dayStats[dayName] = { percentages: [], totalCompleted: 0, days: 0 };
        }
        dayStats[dayName].percentages.push(dayPercentage);
        dayStats[dayName].totalCompleted += completedCount;
        dayStats[dayName].days += 1;
      });

      const bestDaysData = Object.entries(dayStats)
        .map(([day, stats]) => {
          const avgPercentage = stats.percentages.reduce((sum, p) => sum + p, 0) / stats.percentages.length;
          return {
            day,
            percentage: Math.round(avgPercentage),
            completed: Math.round(stats.totalCompleted / stats.days),
            total: activitiesData.length,
            occurrences: stats.days
          };
        })
        .sort((a, b) => b.percentage - a.percentage);
      setBestDays(bestDaysData);

      setLoading(false);
    } catch (error) {
      toast.error('Failed to fetch analytics');
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-indigo-600 border-t-transparent"></div>
      </div>
    );
  }

  const totalCompletions = activityBreakdown.reduce((sum, item) => sum + item.count, 0);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar user={user} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-4xl font-bold font-outfit text-slate-900 mb-2">Analytics Dashboard</h1>
          <p className="text-lg text-slate-600">Track your progress and insights</p>
        </motion.div>

        {/* Summary Cards */}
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
                  Total Completions
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold font-outfit bg-gradient-to-r from-indigo-600 to-pink-600 bg-clip-text text-transparent">
                  {totalCompletions}
                </div>
                <p className="text-sm text-slate-500 mt-1">Last 30 days</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Card className="border-2 border-pink-200 hover:shadow-lg transition-shadow">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold text-slate-500 uppercase tracking-wide flex items-center gap-2">
                  <Award className="w-4 h-4" />
                  Active Activities
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold font-outfit text-pink-600">
                  {activities.length}
                </div>
                <p className="text-sm text-slate-500 mt-1">Currently tracking</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <Card className="border-2 border-green-200 hover:shadow-lg transition-shadow">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold text-slate-500 uppercase tracking-wide flex items-center gap-2">
                  <TrendingUp className="w-4 h-4" />
                  This Week
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold font-outfit text-green-600">
                  {weeklyData.reduce((sum, day) => sum + day.completed, 0)}
                </div>
                <p className="text-sm text-slate-500 mt-1">Completions</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            <Card className="border-2 border-orange-200 hover:shadow-lg transition-shadow">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold text-slate-500 uppercase tracking-wide flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  Best Day
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold font-outfit text-orange-600">
                  {bestDays[0]?.day || 'N/A'}
                </div>
                <p className="text-sm text-slate-500 mt-1">{bestDays[0]?.percentage || 0}% completion</p>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Charts */}
        <Tabs defaultValue="weekly" className="space-y-6">
          <TabsList className="grid w-full md:w-auto grid-cols-2 gap-2">
            <TabsTrigger value="weekly" className="rounded-xl data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:to-pink-600 data-[state=active]:text-white">
              Weekly Trends
            </TabsTrigger>
            <TabsTrigger value="monthly" className="rounded-xl data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:to-pink-600 data-[state=active]:text-white">
              Monthly Overview
            </TabsTrigger>
          </TabsList>

          <TabsContent value="weekly" className="space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Card>
                <CardHeader>
                  <CardTitle className="text-xl font-bold font-outfit">Last 7 Days Performance</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={weeklyData}>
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
          </TabsContent>

          <TabsContent value="monthly" className="space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Card>
                <CardHeader>
                  <CardTitle className="text-xl font-bold font-outfit">4-Week Trend</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={monthlyData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="week" stroke="#64748b" />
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
                      <Line type="monotone" dataKey="completed" stroke="#EC4899" strokeWidth={3} name="Completed" />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </motion.div>
          </TabsContent>
        </Tabs>

        {/* Activity Breakdown and Best Days */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="text-xl font-bold font-outfit">Activity Breakdown</CardTitle>
              </CardHeader>
              <CardContent>
                {activityBreakdown.length > 0 ? (
                  <div className="space-y-4">
                    {activityBreakdown.map((activity, index) => {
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
                  <p className="text-slate-500 text-center py-8">No data available</p>
                )}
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
                <CardTitle className="text-xl font-bold font-outfit">Best Performing Days</CardTitle>
              </CardHeader>
              <CardContent>
                {bestDays.length > 0 ? (
                  <div className="space-y-3">
                    {bestDays.map((day, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-white ${
                              index === 0 ? 'bg-gradient-to-r from-yellow-400 to-orange-500' :
                              index === 1 ? 'bg-gradient-to-r from-slate-400 to-slate-600' :
                              index === 2 ? 'bg-gradient-to-r from-orange-400 to-amber-600' :
                              'bg-slate-400'
                            }`}
                          >
                            {index + 1}
                          </div>
                          <div>
                            <span className="font-semibold text-slate-900 block">{day.day}</span>
                            <span className="text-xs text-slate-500">{day.occurrences} occurrences</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-indigo-600">{day.percentage}%</div>
                          <div className="text-xs text-slate-500">avg completion</div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500 text-center py-8">No data available</p>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
