import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Users, UserPlus, Mail } from "lucide-react";
import { API } from "@/App";
import axios from "axios";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import Navbar from "@/components/Navbar";

export default function FriendsPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [friends, setFriends] = useState([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [friendEmail, setFriendEmail] = useState("");

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const response = await axios.get(`${API}/auth/me`, { withCredentials: true });
        setUser(response.data);
        fetchFriends();
      } catch (error) {
        navigate('/login');
      }
    };

    checkAuth();
  }, [navigate]);

  const fetchFriends = async () => {
    try {
      const response = await axios.get(`${API}/friends`, { withCredentials: true });
      setFriends(response.data);
      setLoading(false);
    } catch (error) {
      toast.error('Failed to fetch friends');
      setLoading(false);
    }
  };

  const handleAddFriend = async () => {
    if (!friendEmail.trim()) {
      toast.error('Please enter a friend\'s email');
      return;
    }

    try {
      await axios.post(
        `${API}/friends/request`,
        { friend_email: friendEmail },
        { withCredentials: true }
      );
      toast.success('Friend added! 🎉');
      setDialogOpen(false);
      setFriendEmail("");
      fetchFriends();
    } catch (error) {
      const message = error.response?.data?.detail || 'Failed to add friend';
      toast.error(message);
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
            <h1 className="text-4xl font-bold font-outfit text-slate-900 mb-2">My Friends</h1>
            <p className="text-lg text-slate-600">Connect and compete with your friends</p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button
                data-testid="add-friend-dialog-btn"
                className="rounded-full bg-gradient-to-r from-indigo-600 to-pink-600 text-white font-bold hover:scale-105 transition-transform shadow-lg"
              >
                <UserPlus className="w-5 h-5 mr-2" />
                Add Friend
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle className="text-2xl font-bold font-outfit">Add Friend</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div>
                  <Label htmlFor="friend-email" className="text-sm font-semibold text-slate-700 mb-2 block">
                    Friend's Email
                  </Label>
                  <Input
                    id="friend-email"
                    data-testid="friend-email-input"
                    type="email"
                    placeholder="friend@example.com"
                    value={friendEmail}
                    onChange={(e) => setFriendEmail(e.target.value)}
                    className="rounded-2xl border-slate-200 focus:border-indigo-500"
                    onKeyPress={(e) => e.key === 'Enter' && handleAddFriend()}
                  />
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
                  data-testid="send-friend-request-btn"
                  onClick={handleAddFriend}
                  className="flex-1 rounded-full bg-gradient-to-r from-indigo-600 to-pink-600 text-white font-bold hover:scale-105 transition-transform"
                >
                  Add Friend
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {friends.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-3xl p-12 text-center shadow-sm border border-slate-100"
          >
            <Users className="w-20 h-20 text-slate-300 mx-auto mb-4" />
            <h3 className="text-2xl font-bold font-outfit text-slate-900 mb-2">No friends yet</h3>
            <p className="text-slate-600 mb-6">Add friends to create challenges and compete together</p>
            <Button
              data-testid="add-first-friend-btn"
              onClick={() => setDialogOpen(true)}
              className="rounded-full bg-gradient-to-r from-indigo-600 to-pink-600 text-white font-bold hover:scale-105 transition-transform"
            >
              <UserPlus className="w-5 h-5 mr-2" />
              Add Your First Friend
            </Button>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {friends.map((friend, index) => (
              <motion.div
                key={friend.user_id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                onClick={() => navigate(`/friends/${friend.user_id}/analytics`)}
                className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 hover:shadow-lg hover:border-indigo-200 transition-all duration-300 group cursor-pointer"
                data-testid={`friend-card-${friend.user_id}`}
              >
                <div className="flex flex-col items-center text-center">
                  <Avatar className="w-20 h-20 border-4 border-indigo-200 mb-4 group-hover:scale-110 transition-transform">
                    <AvatarImage src={friend.picture} alt={friend.name} />
                    <AvatarFallback className="bg-gradient-to-r from-indigo-600 to-pink-600 text-white font-bold text-2xl">
                      {friend.name.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <h3 className="text-xl font-bold font-outfit text-slate-900 mb-1">{friend.name}</h3>
                  <div className="flex items-center gap-2 text-sm text-slate-500 mb-4">
                    <Mail className="w-4 h-4" />
                    <span>{friend.email}</span>
                  </div>
                  <div className="w-full pt-4 border-t border-slate-100 space-y-2">
                    <span className="inline-flex items-center px-4 py-2 rounded-full bg-green-100 text-green-700 text-sm font-semibold">
                      ✓ Connected
                    </span>
                    <p className="text-xs text-slate-500">Click to view analytics</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
