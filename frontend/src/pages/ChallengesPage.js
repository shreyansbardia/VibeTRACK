import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Trophy, Plus, Medal, Crown, Users } from "lucide-react";
import { API } from "@/App";
import axios from "axios";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import Navbar from "@/components/Navbar";

export default function ChallengesPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [challenges, setChallenges] = useState([]);
  const [activities, setActivities] = useState([]);
  const [friends, setFriends] = useState([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [selectedChallenge, setSelectedChallenge] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [newChallenge, setNewChallenge] = useState({
    name: '',
    description: '',
    start_date: new Date().toISOString().split('T')[0],
    end_date: '',
    activity_ids: [],
    participant_user_ids: []
  });

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const response = await axios.get(`${API}/auth/me`, { withCredentials: true });
        setUser(response.data);
        fetchData();
      } catch (error) {
        navigate('/login');
      }
    };

    checkAuth();
  }, [navigate]);

  const fetchData = async () => {
    try {
      const [challengesRes, activitiesRes, friendsRes] = await Promise.all([
        axios.get(`${API}/challenges`, { withCredentials: true }),
        axios.get(`${API}/activities`, { withCredentials: true }),
        axios.get(`${API}/friends`, { withCredentials: true })
      ]);

      setChallenges(challengesRes.data);
      setActivities(activitiesRes.data);
      setFriends(friendsRes.data);
      setLoading(false);
    } catch (error) {
      toast.error('Failed to fetch data');
      setLoading(false);
    }
  };

  const handleCreateChallenge = async () => {
    if (!newChallenge.name.trim()) {
      toast.error('Please enter a challenge name');
      return;
    }
    if (!newChallenge.end_date) {
      toast.error('Please select an end date');
      return;
    }
    if (newChallenge.activity_ids.length === 0) {
      toast.error('Please select at least one activity');
      return;
    }

    try {
      // Convert selected activity IDs to initial_activities format for new API
      const selectedActivitiesData = activities
        .filter(a => newChallenge.activity_ids.includes(a.activity_id))
        .map(a => ({
          name: a.name,
          color: a.color,
          icon: a.icon || 'target'
        }));

      const challengeData = {
        name: newChallenge.name,
        description: newChallenge.description,
        start_date: newChallenge.start_date,
        end_date: newChallenge.end_date,
        is_public: false,
        initial_activities: selectedActivitiesData
      };

      await axios.post(`${API}/challenges`, challengeData, { withCredentials: true });
      toast.success('Challenge created! 🏆');
      setDialogOpen(false);
      setNewChallenge({
        name: '',
        description: '',
        start_date: new Date().toISOString().split('T')[0],
        end_date: '',
        activity_ids: [],
        participant_user_ids: []
      });
      fetchData();
    } catch (error) {
      console.error('Challenge creation error:', error);
      toast.error('Failed to create challenge');
    }
  };

  const viewLeaderboard = async (challenge) => {
    try {
      const response = await axios.get(
        `${API}/challenges/${challenge.challenge_id}/leaderboard`,
        { withCredentials: true }
      );
      setLeaderboard(response.data);
      setSelectedChallenge(challenge);
      setLeaderboardOpen(true);
    } catch (error) {
      toast.error('Failed to fetch leaderboard');
    }
  };

  const toggleActivity = (activityId) => {
    setNewChallenge(prev => ({
      ...prev,
      activity_ids: prev.activity_ids.includes(activityId)
        ? prev.activity_ids.filter(id => id !== activityId)
        : [...prev.activity_ids, activityId]
    }));
  };

  const toggleFriend = (userId) => {
    setNewChallenge(prev => ({
      ...prev,
      participant_user_ids: prev.participant_user_ids.includes(userId)
        ? prev.participant_user_ids.filter(id => id !== userId)
        : [...prev.participant_user_ids, userId]
    }));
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
        {/* Header with Hero Image */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative rounded-3xl overflow-hidden mb-8 h-48 bg-gradient-to-r from-indigo-600 to-pink-600"
        >
          <img
            src="https://images.unsplash.com/photo-1770270402445-b72169c6e48a?crop=entropy&cs=srgb&fm=jpg&q=85"
            alt="Friends"
            className="w-full h-full object-cover opacity-30"
          />
          <div className="absolute inset-0 flex items-center justify-between px-8">
            <div>
              <h1 className="text-4xl font-bold font-outfit text-white mb-2">Challenges</h1>
              <p className="text-lg text-white/90">Compete with friends and reach new heights</p>
            </div>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button
                  data-testid="create-challenge-dialog-btn"
                  className="rounded-full bg-white text-indigo-600 font-bold hover:scale-105 transition-transform shadow-lg"
                >
                  <Plus className="w-5 h-5 mr-2" />
                  Create Challenge
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle className="text-2xl font-bold font-outfit">Create New Challenge</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div>
                    <Label htmlFor="challenge-name" className="text-sm font-semibold text-slate-700 mb-2 block">
                      Challenge Name
                    </Label>
                    <Input
                      id="challenge-name"
                      data-testid="challenge-name-input"
                      placeholder="e.g., 30-Day Fitness Challenge"
                      value={newChallenge.name}
                      onChange={(e) => setNewChallenge({ ...newChallenge, name: e.target.value })}
                      className="rounded-2xl"
                    />
                  </div>
                  <div>
                    <Label htmlFor="description" className="text-sm font-semibold text-slate-700 mb-2 block">
                      Description
                    </Label>
                    <Textarea
                      id="description"
                      data-testid="challenge-description-input"
                      placeholder="Describe the challenge..."
                      value={newChallenge.description}
                      onChange={(e) => setNewChallenge({ ...newChallenge, description: e.target.value })}
                      className="rounded-2xl"
                      rows={3}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="start-date" className="text-sm font-semibold text-slate-700 mb-2 block">
                        Start Date
                      </Label>
                      <Input
                        id="start-date"
                        data-testid="challenge-start-date"
                        type="date"
                        value={newChallenge.start_date}
                        onChange={(e) => setNewChallenge({ ...newChallenge, start_date: e.target.value })}
                        className="rounded-2xl"
                      />
                    </div>
                    <div>
                      <Label htmlFor="end-date" className="text-sm font-semibold text-slate-700 mb-2 block">
                        End Date
                      </Label>
                      <Input
                        id="end-date"
                        data-testid="challenge-end-date"
                        type="date"
                        value={newChallenge.end_date}
                        onChange={(e) => setNewChallenge({ ...newChallenge, end_date: e.target.value })}
                        className="rounded-2xl"
                      />
                    </div>
                  </div>
                  <div>
                    <Label className="text-sm font-semibold text-slate-700 mb-3 block">
                      Select Activities
                    </Label>
                    {activities.length === 0 ? (
                      <p className="text-slate-500 text-sm">No activities yet. Create some activities first.</p>
                    ) : (
                      <div className="space-y-2 max-h-40 overflow-y-auto">
                        {activities.map((activity) => (
                          <div key={activity.activity_id} className="flex items-center space-x-2">
                            <Checkbox
                              id={`activity-${activity.activity_id}`}
                              data-testid={`activity-checkbox-${activity.activity_id}`}
                              checked={newChallenge.activity_ids.includes(activity.activity_id)}
                              onCheckedChange={() => toggleActivity(activity.activity_id)}
                            />
                            <label
                              htmlFor={`activity-${activity.activity_id}`}
                              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                            >
                              {activity.name}
                            </label>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div>
                    <Label className="text-sm font-semibold text-slate-700 mb-3 block">
                      Invite Friends (Optional)
                    </Label>
                    {friends.length === 0 ? (
                      <p className="text-slate-500 text-sm">No friends yet. Add friends to invite them.</p>
                    ) : (
                      <div className="space-y-2 max-h-40 overflow-y-auto">
                        {friends.map((friend) => (
                          <div key={friend.user_id} className="flex items-center space-x-2">
                            <Checkbox
                              id={`friend-${friend.user_id}`}
                              data-testid={`friend-checkbox-${friend.user_id}`}
                              checked={newChallenge.participant_user_ids.includes(friend.user_id)}
                              onCheckedChange={() => toggleFriend(friend.user_id)}
                            />
                            <label
                              htmlFor={`friend-${friend.user_id}`}
                              className="text-sm font-medium leading-none cursor-pointer"
                            >
                              {friend.name}
                            </label>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex gap-3">
                  <Button
                    onClick={() => setDialogOpen(false)}
                    variant="outline"
                    className="flex-1 rounded-full border-2 font-bold"
                  >
                    Cancel
                  </Button>
                  <Button
                    data-testid="save-challenge-btn"
                    onClick={handleCreateChallenge}
                    className="flex-1 rounded-full bg-gradient-to-r from-indigo-600 to-pink-600 text-white font-bold hover:scale-105 transition-transform"
                  >
                    Create Challenge
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </motion.div>

        {/* Challenges List */}
        {challenges.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-3xl p-12 text-center shadow-sm border border-slate-100"
          >
            <Trophy className="w-20 h-20 text-slate-300 mx-auto mb-4" />
            <h3 className="text-2xl font-bold font-outfit text-slate-900 mb-2">No challenges yet</h3>
            <p className="text-slate-600 mb-6">Create your first challenge and invite friends to compete</p>
            <Button
              data-testid="create-first-challenge-btn"
              onClick={() => setDialogOpen(true)}
              className="rounded-full bg-gradient-to-r from-indigo-600 to-pink-600 text-white font-bold hover:scale-105 transition-transform"
            >
              <Plus className="w-5 h-5 mr-2" />
              Create Your First Challenge
            </Button>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {challenges.map((challenge, index) => {
              const isActive = new Date(challenge.end_date) >= new Date();
              return (
                <motion.div
                  key={challenge.challenge_id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="bg-white rounded-3xl p-6 shadow-sm border-2 border-indigo-200 hover:shadow-lg transition-all duration-300"
                  data-testid={`challenge-card-${challenge.challenge_id}`}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-grow">
                      <div className="flex items-center gap-2 mb-2">
                        <Trophy className="w-6 h-6 text-indigo-600" />
                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                          isActive ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'
                        }`}>
                          {isActive ? 'Active' : 'Ended'}
                        </span>
                      </div>
                      <h3 className="text-xl font-bold font-outfit text-slate-900 mb-2">{challenge.name}</h3>
                      <p className="text-sm text-slate-600 mb-3">{challenge.description}</p>
                    </div>
                  </div>
                  <div className="space-y-2 text-sm text-slate-600 mb-4">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">Duration:</span>
                      <span>{new Date(challenge.start_date).toLocaleDateString()} - {new Date(challenge.end_date).toLocaleDateString()}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4" />
                      <span>{challenge.participant_count || 0} participant{(challenge.participant_count || 0) !== 1 ? 's' : ''}</span>
                    </div>
                  </div>
                  <Button
                    data-testid={`view-leaderboard-${challenge.challenge_id}`}
                    onClick={() => viewLeaderboard(challenge)}
                    className="w-full rounded-full bg-gradient-to-r from-indigo-600 to-pink-600 text-white font-bold hover:scale-105 transition-transform"
                  >
                    View Leaderboard
                  </Button>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Leaderboard Dialog */}
      <Dialog open={leaderboardOpen} onOpenChange={setLeaderboardOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold font-outfit">
              {selectedChallenge?.name} Leaderboard
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            {leaderboard.length === 0 ? (
              <p className="text-center text-slate-500 py-8">No progress yet</p>
            ) : (
              <div className="space-y-3">
                {leaderboard.map((entry, index) => (
                  <motion.div
                    key={entry.user_id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className={`flex items-center gap-4 p-4 rounded-2xl ${
                      index === 0 ? 'bg-gradient-to-r from-yellow-100 to-orange-100 border-2 border-yellow-400' :
                      index === 1 ? 'bg-gradient-to-r from-slate-100 to-slate-200 border-2 border-slate-400' :
                      index === 2 ? 'bg-gradient-to-r from-orange-100 to-amber-100 border-2 border-orange-400' :
                      'bg-slate-50 border border-slate-200'
                    }`}
                    data-testid={`leaderboard-entry-${index + 1}`}
                  >
                    <div className="flex-shrink-0">
                      {index === 0 && <Crown className="w-8 h-8 text-yellow-600" />}
                      {index === 1 && <Medal className="w-8 h-8 text-slate-600" />}
                      {index === 2 && <Medal className="w-8 h-8 text-orange-600" />}
                      {index > 2 && (
                        <div className="w-8 h-8 rounded-full bg-slate-300 flex items-center justify-center font-bold text-slate-700">
                          {index + 1}
                        </div>
                      )}
                    </div>
                    <div className="flex-grow">
                      <h4 className="font-bold text-slate-900">{entry.name}</h4>
                      <p className="text-sm text-slate-600">
                        {entry.completed_count} completed • {entry.completion_percentage}% done
                      </p>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
