import { motion } from "framer-motion";
import { Trophy, Users, Calendar, Eye, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ChallengeCard({ challenge, index, onView, onJoin, showJoinButton }) {
  const isActive = new Date(challenge.end_date) >= new Date();

  return (
    <motion.div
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
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold ${
                isActive ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {isActive ? 'Active' : 'Ended'}
            </span>
            {challenge.is_public && (
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-700">
                Public
              </span>
            )}
          </div>
          <h3 className="text-xl font-bold font-outfit text-slate-900 mb-2">{challenge.name}</h3>
          <p className="text-sm text-slate-600 mb-3 line-clamp-2">{challenge.description}</p>
        </div>
      </div>

      <div className="space-y-2 text-sm text-slate-600 mb-4">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4" />
          <span>
            {new Date(challenge.start_date).toLocaleDateString()} -{' '}
            {new Date(challenge.end_date).toLocaleDateString()}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4" />
          <span>{challenge.participant_count} participant{challenge.participant_count !== 1 ? 's' : ''}</span>
        </div>
      </div>

      <div className="flex gap-2">
        <Button
          data-testid={`view-challenge-${challenge.challenge_id}`}
          onClick={() => onView(challenge)}
          className="flex-1 rounded-full bg-gradient-to-r from-indigo-600 to-pink-600 text-white font-bold hover:scale-105 transition-transform"
        >
          <Eye className="w-4 h-4 mr-2" />
          View Details
        </Button>
        {showJoinButton && (
          <Button
            data-testid={`join-challenge-${challenge.challenge_id}`}
            onClick={() => onJoin(challenge)}
            variant="outline"
            className="rounded-full border-2 border-indigo-600 text-indigo-600 font-bold hover:bg-indigo-50"
          >
            <UserPlus className="w-4 h-4 mr-2" />
            Join
          </Button>
        )}
      </div>
    </motion.div>
  );
}
