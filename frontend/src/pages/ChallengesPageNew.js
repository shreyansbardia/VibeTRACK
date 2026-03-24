import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Trophy, Plus, Users, Target, TrendingUp, Eye } from "lucide-react";
import { API } from "@/App";
import axios from "axios";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Navbar from "@/components/Navbar";
import CreateChallengeDialog from "@/components/challenges/CreateChallengeDialog";
import JoinChallengeDialog from "@/components/challenges/JoinChallengeDialog";
import ChallengeCard from "@/components/challenges/ChallengeCard";

export default function ChallengesPageNew() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [myChallenges, setMyChallenges] = useState([]);
  const [publicChallenges, setPublicChallenges] = useState([]);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [joinDialogOpen, setJoinDialogOpen] = useState(false);
  const [selectedChallenge, setSelectedChallenge] = useState(null);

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
      const [myChallengesRes, publicChallengesRes] = await Promise.all([
        axios.get(`${API}/challenges`, { withCredentials: true }),
        axios.get(`${API}/challenges/public`, { withCredentials: true })
      ]);

      setMyChallenges(myChallengesRes.data);
      setPublicChallenges(publicChallengesRes.data.filter(c => !c.is_joined));
      setLoading(false);
    } catch (error) {
      toast.error('Failed to fetch challenges');
      setLoading(false);
    }
  };

  const handleViewChallenge = (challenge) => {
    navigate(`/challenges/${challenge.challenge_id}`);
  };

  const handleJoinChallenge = (challenge) => {
    setSelectedChallenge(challenge);
    setJoinDialogOpen(true);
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
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative rounded-3xl overflow-hidden mb-8 h-48 bg-gradient-to-r from-indigo-600 to-pink-600"
        >
          <img
            src="https://images.unsplash.com/photo-1770270402445-b72169c6e48a?crop=entropy&cs=srgb&fm=jpg&q=85"
            alt="Challenges"
            className="w-full h-full object-cover opacity-30"
          />
          <div className="absolute inset-0 flex items-center justify-between px-8">
            <div>
              <h1 className="text-4xl font-bold font-outfit text-white mb-2">Challenges</h1>
              <p className="text-lg text-white/90">Compete, collaborate, and achieve together</p>
            </div>
            <Button
              data-testid="create-challenge-btn"
              onClick={() => setCreateDialogOpen(true)}
              className="rounded-full bg-white text-indigo-600 font-bold hover:scale-105 transition-transform shadow-lg"
            >
              <Plus className="w-5 h-5 mr-2" />
              Create Challenge
            </Button>
          </div>
        </motion.div>

        {/* Tabs */}
        <Tabs defaultValue="my-challenges" className="space-y-6">
          <TabsList className="grid w-full md:w-auto grid-cols-2 gap-2">
            <TabsTrigger 
              value="my-challenges" 
              className="rounded-xl data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:to-pink-600 data-[state=active]:text-white"
            >
              <Trophy className="w-4 h-4 mr-2" />
              My Challenges ({myChallenges.length})
            </TabsTrigger>
            <TabsTrigger 
              value="discover" 
              className="rounded-xl data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:to-pink-600 data-[state=active]:text-white"
            >
              <Target className="w-4 h-4 mr-2" />
              Discover ({publicChallenges.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="my-challenges">
            {myChallenges.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-3xl p-12 text-center shadow-sm border border-slate-100"
              >
                <Trophy className="w-20 h-20 text-slate-300 mx-auto mb-4" />
                <h3 className="text-2xl font-bold font-outfit text-slate-900 mb-2">No challenges yet</h3>
                <p className="text-slate-600 mb-6">Create your first challenge or browse public challenges to join</p>
                <div className="flex gap-4 justify-center">
                  <Button
                    onClick={() => setCreateDialogOpen(true)}
                    className="rounded-full bg-gradient-to-r from-indigo-600 to-pink-600 text-white font-bold hover:scale-105 transition-transform"
                  >
                    <Plus className="w-5 h-5 mr-2" />
                    Create Challenge
                  </Button>
                </div>
              </motion.div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {myChallenges.map((challenge, index) => (
                  <ChallengeCard
                    key={challenge.challenge_id}
                    challenge={challenge}
                    index={index}
                    onView={handleViewChallenge}
                    showJoinButton={false}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="discover">
            {publicChallenges.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-3xl p-12 text-center shadow-sm border border-slate-100"
              >
                <Target className="w-20 h-20 text-slate-300 mx-auto mb-4" />
                <h3 className="text-2xl font-bold font-outfit text-slate-900 mb-2">No public challenges</h3>
                <p className="text-slate-600 mb-6">Be the first to create a public challenge!</p>
                <Button
                  onClick={() => setCreateDialogOpen(true)}
                  className="rounded-full bg-gradient-to-r from-indigo-600 to-pink-600 text-white font-bold hover:scale-105 transition-transform"
                >
                  <Plus className="w-5 h-5 mr-2" />
                  Create Public Challenge
                </Button>
              </motion.div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {publicChallenges.map((challenge, index) => (
                  <ChallengeCard
                    key={challenge.challenge_id}
                    challenge={challenge}
                    index={index}
                    onView={handleViewChallenge}
                    onJoin={handleJoinChallenge}
                    showJoinButton={true}
                  />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      <CreateChallengeDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        onSuccess={fetchData}
      />

      {selectedChallenge && (
        <JoinChallengeDialog
          open={joinDialogOpen}
          onOpenChange={setJoinDialogOpen}
          challenge={selectedChallenge}
          onSuccess={fetchData}
        />
      )}
    </div>
  );
}
