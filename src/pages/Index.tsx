import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { LogIn, UserPlus } from 'lucide-react';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import { useState } from 'react';
import StartLearningDialog from '@/components/StartLearningDialog';

const MODES = [
  {
    title: "Explain Mode",
    focus: "Test your understanding",
    description: "Teach the AI a topic in your own words. It plays the learner and asks follow-up questions that reveal what you know and where your explanation needs more detail.",
  },
  {
    title: "Presentation Mode",
    focus: "Practice your delivery",
    description: "Rehearse a talk and get tips on clarity, structure, and delivery. Turn on the mic for pacing and pauses, and the camera for posture and body-language feedback.",
  },
];

const FEATURES = [
  {
    title: "Interactive Learning",
    description: "Teach concepts to our AI and get real-time feedback on your explanations.",
  },
  {
    title: "Smart Analysis",
    description: "Receive detailed feedback on clarity, pacing, and structure of your explanations.",
  },
];

const Index = () => {
  const navigate = useNavigate();
  const [showStartDialog, setShowStartDialog] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur-sm">
        <div className="container mx-auto flex flex-wrap items-center justify-between gap-2 px-4 py-3">
          <Link to="/" className="rounded-sm text-lg font-bold text-primary hover:underline sm:text-2xl">AI Reverse Learning</Link>
          <div className="flex items-center gap-2 sm:gap-4">
            <ThemeSwitcher />
            <Button 
              variant="outline" 
              onClick={() => navigate('/login')}
            >
              <LogIn className="mr-2 h-4 w-4" /> Login
            </Button>
            <Button 
              variant="default" 
              onClick={() => navigate('/signup')}
            >
              <UserPlus className="mr-2 h-4 w-4" /> Sign Up
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 pb-16">
        {/* Hero Section */}
        <section className="py-6 text-center sm:py-10">
          <h1 className="mb-2 bg-gradient-to-r from-purple-600 to-blue-500 bg-clip-text text-3xl font-bold text-transparent sm:text-4xl">
            Teach a topic or rehearse a talk
          </h1>
          <p className="mx-auto mb-5 max-w-2xl text-muted-foreground">
            Choose what you want to practice with your AI audience.
          </p>
          <div className="mx-auto mb-5 grid max-w-4xl gap-3 text-left sm:grid-cols-2 sm:gap-5">
            {MODES.map(mode => (
              <Card key={mode.title} className="border-border">
                <CardContent className="p-4 sm:p-6">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{mode.focus}</p>
                  <h2 className="mb-1 text-xl font-semibold">{mode.title}</h2>
                  <p className="text-sm text-muted-foreground sm:text-base">{mode.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
          <Button 
            size="lg"
            onClick={() => setShowStartDialog(true)} 
            className="bg-gradient-to-r from-purple-600 to-blue-500 hover:opacity-90"
          >
            Start Learning Now
          </Button>
        </section>

        {/* Features Section */}
        <section className="py-6 sm:py-10">
          <h2 className="mb-6 text-center text-2xl font-semibold">Key Features</h2>
          <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2">
            {FEATURES.map((feature) => (
              <Card key={feature.title} className="border border-border/50">
                <CardContent className="pt-6">
                  <h3 className="text-xl font-medium mb-2">{feature.title}</h3>
                  <p className="text-muted-foreground">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <StartLearningDialog 
          isOpen={showStartDialog} 
          onClose={() => setShowStartDialog(false)} 
        />
      </main>
    </div>
  );
};

export default Index;
