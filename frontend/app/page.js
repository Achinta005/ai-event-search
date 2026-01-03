"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./context/authContext";
import { 
  Search, 
  Calendar, 
  MapPin, 
  Users, 
  Sparkles, 
  Zap,
  ArrowRight,
  Clock,
  Globe,
  TrendingUp
} from "lucide-react";

export default function HomePage() {
  const { isAuthenticated, isAuthLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isAuthLoading && isAuthenticated) {
      router.replace("/event-search");
    }
  }, [isAuthenticated, isAuthLoading]);

  if (isAuthLoading) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 relative overflow-hidden">
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-purple-500/20 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-pink-500/20 rounded-full blur-3xl animate-pulse" style={{ animationDelay: "1s" }}></div>
        <div className="absolute top-1/2 left-1/2 w-96 h-96 bg-blue-500/20 rounded-full blur-3xl animate-pulse" style={{ animationDelay: "0.5s" }}></div>
      </div>

      <div className="relative z-10">
        {/* Hero Section */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-16">
          <div className="text-center mb-16">
            {/* Logo/Icon */}
            <div className="inline-flex items-center justify-center gap-3 mb-6">
              <div className="relative">
                <Sparkles className="w-16 h-16 text-yellow-400 animate-pulse" />
                <Zap className="w-8 h-8 text-purple-400 absolute -bottom-1 -right-1" />
              </div>
            </div>

            {/* Main Heading */}
            <h1 className="text-5xl md:text-7xl font-bold mb-6 bg-gradient-to-r from-white via-purple-200 to-pink-200 bg-clip-text text-transparent">
              Discover Events
              <br />
              <span className="text-4xl md:text-6xl">In Real-Time</span>
            </h1>

            {/* Subheading */}
            <p className="text-xl md:text-2xl text-purple-200 mb-12 max-w-3xl mx-auto leading-relaxed">
              Search, explore, and connect with events happening around you. 
              Get instant results with live streaming technology.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
              <a
                href="/register"
                className="group px-8 py-4 bg-gradient-to-r from-purple-600 to-pink-600 text-white font-semibold rounded-xl hover:from-purple-700 hover:to-pink-700 transition-all hover:shadow-2xl hover:scale-105 flex items-center gap-2 text-lg"
              >
                Get Started
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </a>
              <a
                href="/login"
                className="px-8 py-4 bg-white/10 backdrop-blur-lg text-white font-semibold rounded-xl hover:bg-white/20 transition-all border-2 border-white/20 hover:border-white/40 flex items-center gap-2 text-lg"
              >
                Sign In
              </a>
            </div>
          </div>

          {/* Features Grid */}
          <div className="grid md:grid-cols-3 gap-6 mt-20">
            <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-8 border border-white/20 hover:bg-white/15 transition-all hover:scale-105">
              <div className="bg-purple-500/20 w-14 h-14 rounded-xl flex items-center justify-center mb-4">
                <Search className="w-7 h-7 text-purple-300" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3">
                Real-Time Search
              </h3>
              <p className="text-purple-200 leading-relaxed">
                Get instant results as you search. Our streaming technology delivers events to you live.
              </p>
            </div>

            <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-8 border border-white/20 hover:bg-white/15 transition-all hover:scale-105">
              <div className="bg-pink-500/20 w-14 h-14 rounded-xl flex items-center justify-center mb-4">
                <Globe className="w-7 h-7 text-pink-300" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3">
                Global Coverage
              </h3>
              <p className="text-purple-200 leading-relaxed">
                Discover events from around the world, all aggregated in one powerful platform.
              </p>
            </div>

            <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-8 border border-white/20 hover:bg-white/15 transition-all hover:scale-105">
              <div className="bg-blue-500/20 w-14 h-14 rounded-xl flex items-center justify-center mb-4">
                <TrendingUp className="w-7 h-7 text-blue-300" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3">
                Smart Aggregation
              </h3>
              <p className="text-purple-200 leading-relaxed">
                Our intelligent system aggregates events from multiple sources for comprehensive results.
              </p>
            </div>
          </div>

          {/* How It Works Section */}
          <div className="mt-24">
            <h2 className="text-3xl md:text-4xl font-bold text-center text-white mb-12">
              How It Works
            </h2>

            <div className="grid md:grid-cols-3 gap-8">
              <div className="text-center">
                <div className="bg-gradient-to-br from-purple-500 to-pink-500 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 text-white font-bold text-2xl shadow-lg">
                  1
                </div>
                <h3 className="text-xl font-semibold text-white mb-2">
                  Create Account
                </h3>
                <p className="text-purple-200">
                  Sign up in seconds to start exploring events
                </p>
              </div>

              <div className="text-center">
                <div className="bg-gradient-to-br from-blue-500 to-purple-500 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 text-white font-bold text-2xl shadow-lg">
                  2
                </div>
                <h3 className="text-xl font-semibold text-white mb-2">
                  Search Events
                </h3>
                <p className="text-purple-200">
                  Enter your query and watch results stream in real-time
                </p>
              </div>

              <div className="text-center">
                <div className="bg-gradient-to-br from-pink-500 to-purple-500 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 text-white font-bold text-2xl shadow-lg">
                  3
                </div>
                <h3 className="text-xl font-semibold text-white mb-2">
                  Discover & Connect
                </h3>
                <p className="text-purple-200">
                  Find the perfect events and start connecting
                </p>
              </div>
            </div>
          </div>

          {/* Stats Section */}
          <div className="mt-24 bg-white/10 backdrop-blur-lg rounded-3xl p-12 border border-white/20">
            <div className="grid md:grid-cols-3 gap-8 text-center">
              <div>
                <div className="flex items-center justify-center gap-2 mb-2">
                  <Calendar className="w-6 h-6 text-purple-300" />
                  <div className="text-4xl font-bold text-white">10K+</div>
                </div>
                <p className="text-purple-200">Events Aggregated Daily</p>
              </div>

              <div>
                <div className="flex items-center justify-center gap-2 mb-2">
                  <Clock className="w-6 h-6 text-pink-300" />
                  <div className="text-4xl font-bold text-white">&lt;1s</div>
                </div>
                <p className="text-purple-200">Average Search Time</p>
              </div>

              <div>
                <div className="flex items-center justify-center gap-2 mb-2">
                  <Users className="w-6 h-6 text-blue-300" />
                  <div className="text-4xl font-bold text-white">500+</div>
                </div>
                <p className="text-purple-200">Active Users</p>
              </div>
            </div>
          </div>

          {/* Final CTA */}
          <div className="mt-24 text-center">
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-6">
              Ready to Start Discovering?
            </h2>
            <p className="text-xl text-purple-200 mb-8 max-w-2xl mx-auto">
              Join hundreds of users already exploring events in real-time
            </p>
            <a
              href="/register"
              className="inline-flex items-center gap-2 px-10 py-5 bg-gradient-to-r from-purple-600 to-pink-600 text-white font-bold rounded-xl hover:from-purple-700 hover:to-pink-700 transition-all hover:shadow-2xl hover:scale-105 text-lg"
            >
              Create Free Account
              <Sparkles className="w-5 h-5" />
            </a>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-white/10 mt-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="text-center text-purple-200 text-sm">
              © 2026 Event Discovery. All rights reserved.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}