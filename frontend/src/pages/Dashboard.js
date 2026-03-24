import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Target, TrendingUp, Flame, Plus, CheckCircle2, Circle, Calendar as CalendarIcon, ChevronLeft, ChevronRight, Bell, BellOff } from "lucide-react";
import { API } from "@/App";
import axios from "axios";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import confetti from "canvas-confetti";
import Navbar from "@/components/Navbar";
import notificationService from "@/services/notificationService";
import { format } from "date-fns";

export default function Dashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(location.state?.user || null);
  const [loading, setLoading] = useState(!user);
  const [activities, setActivities] = useState([]);
  const [todayLogs, setTodayLogs] = useState([]);
  const [stats, setStats] = useState(null);
  const [confettiShown, setConfettiShown] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);

  const today = new Date().toISOString().split('T')[0];
  const viewingDate = selectedDate.toISOString().split('T')[0];
  const isToday = viewingDate === today;

  useEffect(() => {
    if (user) {
      setLoading(false);
      fetchData();
      return;
    }

    const checkAuth = async () => {
      try {
        const response = await axios.get(`${API}/auth/me`, { withCredentials: true });
        setUser(response.data);
        setLoading(false);
        fetchData();
      } catch (error) {
        navigate('/login');
      }
    };

    checkAuth();
  }, [user, navigate]);

  useEffect(() => {
    fetchData();
  }, [selectedDate]);

  useEffect(() => {
    const hasPermission = notificationService.checkPermission();
    setNotificationsEnabled(hasPermission);
  }, []);

  const fetchData = async () => {
    try {
      const [activitiesRes, logsRes, statsRes] = await Promise.all([
        axios.get(`${API}/activities`, { withCredentials: true }),
        axios.get(`${API}/logs/${viewingDate}`, { withCredentials: true }),
        axios.get(`${API}/stats/overview`, { withCredentials: true })
      ]);

      setActivities(activitiesRes.data);
      setTodayLogs(logsRes.data);
      setStats(statsRes.data);
    } catch (error) {
      console.error('Failed to fetch data:', error);
    }
  };

  const toggleNotifications = async () => {
    if (!notificationsEnabled) {
      const granted = await notificationService.requestPermission();
      if (granted) {
        setNotificationsEnabled(true);
        notificationService.scheduleDailyReminder(9, 0);
        toast.success('Notifications enabled! Daily reminders set for 9:00 AM');
      } else {
        toast.error('Notification permission denied');
      }
    } else {
      setNotificationsEnabled(false);
      toast.success('Notifications disabled');
    }
  };

  const toggleActivity = async (activityId) => {
    if (!isToday) {
      toast.error('You can only update activities for today');
      return;
    }

    try {
      const response = await axios.post(
        `${API}/logs/toggle`,
        { activity_id: activityId, date: today },
        { withCredentials: true }
      );

      const activity = activities.find(a => a.activity_id === activityId);

      setTodayLogs(prev => {
        const exists = prev.find(log => log.activity_id === activityId);
        if (exists) {
          return prev.map(log => 
            log.activity_id === activityId ? response.data : log
          );
        }
        return [...prev, response.data];
      });

      await fetchData();

      // Notify on activity completion
      if (response.data.completed && notificationsEnabled) {
        notificationService.notifyActivityComplete(activity?.name || 'Activity');
      }

      const completedCount = todayLogs.filter(log => log.completed).length + (response.data.completed ? 1 : 0);
      
      // Check if all activities completed
      if (completedCount === activities.length && activities.length > 0 && !confettiShown) {
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 }
        });
        setConfettiShown(true);
        toast.success('Amazing! All activities completed today! 🎉');
        
        if (notificationsEnabled) {
          notificationService.notifyAllComplete();
        }
      }

      // Check for streak milestones
      if (stats?.current_streak && [3, 7, 14, 30, 60, 100].includes(stats.current_streak) && notificationsEnabled) {
        notificationService.notifyStreak(stats.current_streak);
      }
    } catch (error) {
      toast.error('Failed to update activity');
    }
  };

  const goToToday = () => {
    setSelectedDate(new Date());
  };

  const goToPreviousDay = () => {
    const newDate = new Date(selectedDate);
    newDate.setDate(newDate.getDate() - 1);
    setSelectedDate(newDate);
  };

  const goToNextDay = () => {
    const newDate = new Date(selectedDate);
    newDate.setDate(newDate.getDate() + 1);
    if (newDate <= new Date()) {
      setSelectedDate(newDate);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-indigo-600 border-t-transparent"></div>
        </div>
      </div>
    );
  }

  const completionRate = stats?.completion_rate || 0;

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar user={user} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Section */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-4xl md:text-5xl font-bold font-outfit text-slate-900 mb-2">
                Welcome back, {user?.name?.split(' ')[0]}! 👋
              </h1>
              <p className="text-lg text-slate-600">Let's make today count</p>
            </div>
            <div className="flex items-center gap-3">
              <Button
                data-testid="notification-toggle"
                onClick={toggleNotifications}
                variant="outline"
                className="rounded-full border-2 font-bold"
              >
                {notificationsEnabled ? <Bell className="w-5 h-5 mr-2" /> : <BellOff className="w-5 h-5 mr-2" />}
                {notificationsEnabled ? 'Notifications On' : 'Enable Notifications'}
              </Button>
            </div>
          </div>
        </motion.div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 hover:shadow-md transition-shadow duration-300"
            data-testid="daily-progress-card"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wide">Today's Progress</h3>
              <Target className="w-6 h-6 text-indigo-600" />
            </div>
            <div className="relative w-32 h-32 mx-auto mb-4">
              <svg className="w-full h-full transform -rotate-90">
                <circle
                  cx="64"
                  cy="64"
                  r="56"
                  stroke="#E2E8F0"
                  strokeWidth="12"
                  fill="none"
                />
                <circle
                  cx="64"
                  cy="64"
                  r="56"
                  stroke="url(#gradient)"
                  strokeWidth="12"
                  fill="none"
                  strokeDasharray={`${2 * Math.PI * 56}`}
                  strokeDashoffset={`${2 * Math.PI * 56 * (1 - completionRate / 100)}`}
                  strokeLinecap="round"
                />
                <defs>
                  <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#6366F1" />
                    <stop offset="100%" stopColor="#EC4899" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-3xl font-bold font-outfit text-slate-900">{Math.round(completionRate)}%</span>
              </div>
            </div>
            <p className="text-center text-slate-600">
              {stats?.completed_today || 0} of {stats?.total_activities || 0} activities
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 hover:shadow-md transition-shadow duration-300"
            data-testid="streak-card"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wide">Current Streak</h3>
              <Flame className="w-6 h-6 text-orange-500" />
            </div>
            <div className="text-center py-6">
              <div className="text-6xl font-bold font-outfit bg-gradient-to-r from-orange-400 to-rose-400 bg-clip-text text-transparent mb-2">
                {stats?.current_streak || 0}
              </div>
              <p className="text-slate-600 font-medium">days in a row</p>
            </div>
            <p className="text-center text-sm text-slate-500">Keep going! 🔥</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-gradient-to-br from-indigo-500 to-pink-500 rounded-3xl p-6 shadow-lg text-white"
            data-testid="quick-add-card"
          >
            <h3 className="text-sm font-semibold uppercase tracking-wide mb-4">Quick Actions</h3>
            <div className="space-y-3">
              <Button
                data-testid="add-activity-btn"
                onClick={() => navigate('/activities')}
                className="w-full bg-white text-indigo-600 hover:bg-slate-50 rounded-2xl font-bold transition-all duration-200 hover:scale-105"
              >
                <Plus className="w-5 h-5 mr-2" />
                Add Activity
              </Button>
              <Button
                data-testid="create-challenge-btn"
                onClick={() => navigate('/challenges')}
                className="w-full bg-white/20 backdrop-blur-sm text-white hover:bg-white/30 rounded-2xl font-bold transition-all duration-200 hover:scale-105"
              >
                <TrendingUp className="w-5 h-5 mr-2" />
                Create Challenge
              </Button>
            </div>
          </motion.div>
        </div>

        {/* Today's Activities */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-100"
          data-testid="todays-activities-section"
        >
          <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-6 gap-4">
            <h2 className="text-2xl font-bold font-outfit text-slate-900">
              {isToday ? "Today's Activities" : `Activities for ${format(selectedDate, 'MMM dd, yyyy')}`}
            </h2>
            
            <div className="flex items-center gap-2">
              <Button
                onClick={goToPreviousDay}
                variant="outline"
                size="icon"
                className="rounded-full"
              >
                <ChevronLeft className="w-5 h-5" />
              </Button>
              
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="rounded-full font-semibold"
                    data-testid="calendar-picker"
                  >
                    <CalendarIcon className="w-5 h-5 mr-2" />
                    {isToday ? 'Today' : format(selectedDate, 'MMM dd')}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="end">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={(date) => date && setSelectedDate(date)}
                    disabled={(date) => date > new Date()}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>

              <Button
                onClick={goToNextDay}
                variant="outline"
                size="icon"
                className="rounded-full"
                disabled={isToday}
              >
                <ChevronRight className="w-5 h-5" />
              </Button>

              {!isToday && (
                <Button
                  onClick={goToToday}
                  variant="outline"
                  className="rounded-full font-semibold ml-2"
                >
                  Go to Today
                </Button>
              )}
            </div>
          </div>
          
          {activities.length === 0 ? (
            <div className="text-center py-12">
              <Target className="w-16 h-16 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500 mb-4">No activities yet. Start by adding your first activity!</p>
              <Button
                data-testid="add-first-activity-btn"
                onClick={() => navigate('/activities')}
                className="rounded-full bg-gradient-to-r from-indigo-600 to-pink-600 text-white font-bold hover:scale-105 transition-transform"
              >
                <Plus className="w-5 h-5 mr-2" />
                Add Your First Activity
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {activities.map((activity, index) => {
                const log = todayLogs.find(log => log.activity_id === activity.activity_id);
                const isCompleted = log?.completed || false;

                return (
                  <motion.div
                    key={activity.activity_id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                    onClick={() => toggleActivity(activity.activity_id)}
                    className="flex items-center gap-4 p-4 rounded-2xl border-2 border-slate-100 hover:border-indigo-200 cursor-pointer transition-all duration-200 hover:shadow-md group"
                    data-testid={`activity-item-${activity.activity_id}`}
                    style={{
                      borderColor: isCompleted ? activity.color : undefined,
                      backgroundColor: isCompleted ? `${activity.color}10` : undefined
                    }}
                  >
                    <div className="flex-shrink-0">
                      {isCompleted ? (
                        <CheckCircle2 
                          className="w-8 h-8 transition-transform duration-200 group-hover:scale-110" 
                          style={{ color: activity.color }}
                        />
                      ) : (
                        <Circle className="w-8 h-8 text-slate-300 transition-transform duration-200 group-hover:scale-110" />
                      )}
                    </div>
                    <div className="flex-grow">
                      <h3 className="font-semibold text-slate-900">{activity.name}</h3>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
