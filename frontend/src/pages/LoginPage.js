import { motion } from "framer-motion";
import { Rocket, TrendingUp, Users, Target } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function LoginPage() {
  const handleGoogleLogin = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    const redirectUrl = window.location.origin + '/dashboard';
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  return (
    <div className="min-h-screen flex">
      {/* Left Side - Hero Image */}
      <motion.div 
        initial={{ opacity: 0, x: -50 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.6 }}
        className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-gradient-to-br from-indigo-600 to-pink-600"
      >
        <div className="absolute inset-0">
          <img 
            src="https://images.unsplash.com/photo-1768734291731-8621376fee6e?crop=entropy&cs=srgb&fm=jpg&q=85"
            alt="Runner"
            className="w-full h-full object-cover opacity-40"
          />
        </div>
        <div className="relative z-10 flex flex-col justify-center items-start p-16 text-white">
          <h1 className="text-5xl font-bold font-outfit mb-4">VibeTrack</h1>
          <p className="text-2xl font-medium mb-8 leading-relaxed">
            Transform your habits.<br />
            Challenge your friends.<br />
            Celebrate your wins.
          </p>
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Target className="w-6 h-6" />
              <span className="text-lg">Track daily activities</span>
            </div>
            <div className="flex items-center gap-3">
              <TrendingUp className="w-6 h-6" />
              <span className="text-lg">Build streaks that stick</span>
            </div>
            <div className="flex items-center gap-3">
              <Users className="w-6 h-6" />
              <span className="text-lg">Compete with friends</span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Right Side - Login Form */}
      <motion.div 
        initial={{ opacity: 0, x: 50 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.6, delay: 0.2 }}
        className="w-full lg:w-1/2 flex items-center justify-center p-8 bg-slate-50"
      >
        <div className="max-w-md w-full">
          <div className="text-center mb-12">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", delay: 0.4 }}
              className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-r from-indigo-600 to-pink-600 mb-6"
            >
              <Rocket className="w-10 h-10 text-white" />
            </motion.div>
            <h2 className="text-4xl font-bold font-outfit text-slate-900 mb-3">Welcome Back</h2>
            <p className="text-lg text-slate-600">Sign in to continue your journey</p>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
          >
            <Button
              data-testid="google-login-btn"
              onClick={handleGoogleLogin}
              className="w-full h-14 text-lg font-bold rounded-full bg-gradient-to-r from-indigo-600 to-pink-600 hover:from-indigo-700 hover:to-pink-700 text-white shadow-lg shadow-indigo-200 hover:shadow-xl hover:scale-105 transition-all duration-300"
            >
              <svg className="w-6 h-6 mr-3" viewBox="0 0 24 24">
                <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              Sign in with Google
            </Button>

            <p className="text-center text-sm text-slate-500 mt-8">
              By continuing, you agree to our Terms & Privacy Policy
            </p>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}
