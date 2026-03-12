"use client";

import { motion } from "framer-motion";
import {
  ArrowRight,
  Brain,
  FileText,
  Link2,
  Lock,
  Mic,
  Play,
  Send,
  Sparkles,
  Target,
  Wand2,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5 },
};

const staggerContainer = {
  animate: {
    transition: {
      staggerChildren: 0.1,
    },
  },
};

function Navigation() {
  return (
    <motion.header
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="fixed left-0 right-0 top-0 z-50 border-b border-zinc-200 bg-white/80 backdrop-blur-xl dark:border-zinc-800/50 dark:bg-zinc-950/80"
    >
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-emerald-600">
            <Brain className="h-5 w-5 text-white" />
          </div>
          <span className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white">
            AIHR
          </span>
        </Link>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            className="border-zinc-300 bg-transparent text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
            asChild
          >
            <a href="#contact">Get Contact</a>
          </Button>
          <Button
            variant="ghost"
            className="text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
            asChild
          >
            <Link href="/login">Sign In</Link>
          </Button>
          <ThemeToggle />
        </div>
      </nav>
    </motion.header>
  );
}

function WaveformVisualization() {
  const heights = [20, 32, 24, 40, 28, 36, 22, 44, 30, 26, 38, 20, 34, 28, 42, 24, 36, 30, 22, 40];
  const durations = [0.9, 1.0, 0.85, 1.1, 0.95, 1.05, 0.9, 1.15, 1.0, 0.88, 1.08, 0.92, 1.02, 0.96, 1.12, 0.94, 1.06, 0.98, 0.9, 1.1];
  
  return (
    <div className="flex h-12 items-center justify-center gap-1">
      {heights.map((height, i) => (
        <motion.div
          key={i}
          className="w-1 rounded-full bg-gradient-to-t from-emerald-500/50 to-emerald-400"
          animate={{
            height: [12, height, 12],
          }}
          transition={{
            duration: durations[i],
            repeat: Infinity,
            repeatType: "reverse",
            delay: i * 0.05,
          }}
        />
      ))}
    </div>
  );
}

function InterviewMockup() {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.8, delay: 0.3 }}
      className="relative mx-auto w-full max-w-2xl"
    >
      <div className="absolute -inset-4 rounded-3xl bg-gradient-to-r from-emerald-500/20 via-sky-500/10 to-rose-500/20 blur-2xl" />

      <div className="relative overflow-hidden rounded-2xl border border-zinc-300 bg-white/90 shadow-2xl dark:border-zinc-700/50 dark:bg-zinc-900/90">
        <div className="flex items-center gap-2 border-b border-zinc-200 bg-zinc-100 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex gap-1.5">
            <div className="h-3 w-3 rounded-full bg-rose-500/80" />
            <div className="h-3 w-3 rounded-full bg-amber-500/80" />
            <div className="h-3 w-3 rounded-full bg-emerald-500/80" />
          </div>
          <div className="ml-4 flex-1 rounded-md bg-zinc-200 px-3 py-1 text-center text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
            AI Interview Room
          </div>
        </div>

        <div className="relative px-6 py-10">
          <div className="absolute inset-0 grid-pattern opacity-50" />

          <motion.div
            className="relative mx-auto flex h-40 w-40 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/5"
            animate={{
              scale: [1, 1.05, 1],
              boxShadow: [
                "0 0 0 0 rgba(16, 185, 129, 0.2)",
                "0 0 0 20px rgba(16, 185, 129, 0)",
                "0 0 0 0 rgba(16, 185, 129, 0)",
              ],
            }}
            transition={{
              duration: 2.5,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          >
            <div className="text-center">
              <Mic className="mx-auto mb-2 h-8 w-8 text-emerald-500 dark:text-emerald-400" />
              <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">AI Interviewer</p>
              <p className="text-xs text-emerald-600 dark:text-emerald-400">Listening...</p>
            </div>
          </motion.div>

          <div className="mt-8">
            <WaveformVisualization />
          </div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1 }}
            className="mt-6 rounded-lg border border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-800 dark:bg-zinc-900/80"
          >
            <p className="text-center text-sm text-zinc-700 dark:text-zinc-300">
              &quot;Tell me about a challenging project you led and how you
              handled it...&quot;
            </p>
          </motion.div>
        </div>

        <div className="flex items-center justify-center gap-4 border-t border-zinc-200 bg-zinc-50/50 px-6 py-4 dark:border-zinc-800 dark:bg-zinc-900/50">
          <div className="flex items-center gap-2 rounded-full bg-emerald-500/10 px-4 py-2 text-sm text-emerald-600 dark:text-emerald-400">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500 dark:bg-emerald-400" />
            Recording
          </div>
          <div className="text-sm text-zinc-500">12:34 elapsed</div>
        </div>
      </div>
    </motion.div>
  );
}

function HeroSection() {
  return (
    <section className="relative min-h-screen overflow-hidden pt-16">
      <div className="absolute inset-0 gradient-hero" />
      <div className="absolute inset-0 grid-pattern" />

      <div className="relative mx-auto max-w-7xl px-6 pb-20 pt-24 lg:pt-32">
        <motion.div
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          className="text-center"
        >
          <motion.div
            variants={fadeInUp}
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-600 dark:text-emerald-400"
          >
            <Sparkles className="h-4 w-4" />
            AI-Powered Interview Automation
          </motion.div>

          <motion.h1
            variants={fadeInUp}
            className="mx-auto max-w-4xl text-4xl font-bold tracking-tight text-zinc-900 dark:text-white sm:text-5xl md:text-6xl lg:text-7xl"
          >
            Hire Smarter, Faster,
            <br />
            <span className="text-gradient">and Without the Burnout.</span>
          </motion.h1>

          <motion.p
            variants={fadeInUp}
            className="mx-auto mt-6 max-w-2xl text-lg text-zinc-600 dark:text-zinc-400 sm:text-xl"
          >
            Deploy autonomous AI recruiters that conduct, transcribe, and
            analyze voice interviews at scale.{" "}
            <span className="text-emerald-600 dark:text-emerald-400">
              Save 80% of your screening time.
            </span>
          </motion.p>

          <motion.div
            variants={fadeInUp}
            className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row"
          >
            <Button
              size="lg"
              className="h-12 bg-emerald-600 px-8 text-base font-semibold text-white shadow-lg shadow-emerald-500/20 transition-all hover:bg-emerald-500 hover:shadow-emerald-500/30"
              asChild
            >
              <Link href="/login">
                Get Started
                <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="h-12 border-zinc-300 bg-transparent px-8 text-base font-semibold text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
              asChild
            >
              <a href="#contact">
                <Play className="mr-2 h-4 w-4" />
                Watch Demo
              </a>
            </Button>
          </motion.div>
        </motion.div>

        <div className="mt-16 lg:mt-20">
          <InterviewMockup />
        </div>
      </div>
    </section>
  );
}

function ProcessStep({
  step,
  icon: Icon,
  title,
  description,
  color,
}: {
  step: number;
  icon: typeof Wand2;
  title: string;
  description: string;
  color: "emerald" | "sky" | "rose";
}) {
  const colors = {
    emerald: {
      bg: "bg-emerald-500/10",
      border: "border-emerald-500/30",
      text: "text-emerald-600 dark:text-emerald-400",
      gradient: "from-emerald-500/20",
    },
    sky: {
      bg: "bg-sky-500/10",
      border: "border-sky-500/30",
      text: "text-sky-600 dark:text-sky-400",
      gradient: "from-sky-500/20",
    },
    rose: {
      bg: "bg-rose-500/10",
      border: "border-rose-500/30",
      text: "text-rose-600 dark:text-rose-400",
      gradient: "from-rose-500/20",
    },
  };

  const colorClasses = colors[color];

  return (
    <motion.div
      variants={fadeInUp}
      className="group relative flex flex-col items-center text-center"
    >
      <div
        className={`relative mb-6 flex h-20 w-20 items-center justify-center rounded-2xl border ${colorClasses.border} ${colorClasses.bg} transition-transform duration-300 group-hover:scale-110`}
      >
        <Icon className={`h-10 w-10 ${colorClasses.text}`} />
        <div
          className={`absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full border border-zinc-300 bg-white text-sm font-bold dark:border-zinc-700 dark:bg-zinc-900 ${colorClasses.text}`}
        >
          {step}
        </div>
      </div>
      <h3 className="mb-2 text-xl font-semibold text-zinc-900 dark:text-white">{title}</h3>
      <p className="text-zinc-600 dark:text-zinc-400">{description}</p>
    </motion.div>
  );
}

function MagicLinkSection() {
  return (
    <section className="relative overflow-hidden py-24">
      <div className="absolute inset-0 gradient-mesh opacity-30" />

      <div className="relative mx-auto max-w-7xl px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center"
        >
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-sky-500/20 bg-sky-500/10 px-4 py-2 text-sm text-sky-600 dark:text-sky-400">
            <Link2 className="h-4 w-4" />
            The Magic Link
          </div>
          <h2 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-white sm:text-4xl md:text-5xl">
            Three Steps to Smarter Hiring
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-zinc-600 dark:text-zinc-400">
            Set up once, scale infinitely. Our magic link technology makes
            candidate screening effortless.
          </p>
        </motion.div>

        <motion.div
          variants={staggerContainer}
          initial="initial"
          whileInView="animate"
          viewport={{ once: true }}
          className="mt-16 grid gap-8 md:grid-cols-3"
        >
          <ProcessStep
            step={1}
            icon={Wand2}
            title="Create"
            description="Define the role requirements and customize your AI interviewer's persona to match your company culture."
            color="emerald"
          />
          <ProcessStep
            step={2}
            icon={Send}
            title="Share"
            description="Send the magic link to candidates. They can complete the interview anytime, anywhere, on any device."
            color="sky"
          />
          <ProcessStep
            step={3}
            icon={Target}
            title="Analyze"
            description="Review AI-generated reports with calibrated scores, transcripts, and actionable insights."
            color="rose"
          />
        </motion.div>

        <div className="relative mt-16">
          <div className="absolute left-1/4 right-1/4 top-1/2 hidden h-px -translate-y-1/2 bg-gradient-to-r from-emerald-500/50 via-sky-500/50 to-rose-500/50 md:block" />
        </div>
      </div>
    </section>
  );
}

function FeatureCard({
  icon: Icon,
  title,
  description,
  highlight,
}: {
  icon: typeof Mic;
  title: string;
  description: string;
  highlight: "emerald" | "sky" | "rose" | "amber";
}) {
  const highlights = {
    emerald: {
      iconBg: "bg-emerald-500/10",
      iconColor: "text-emerald-600 dark:text-emerald-400",
      hoverBorder: "hover:border-emerald-500/30",
    },
    sky: {
      iconBg: "bg-sky-500/10",
      iconColor: "text-sky-600 dark:text-sky-400",
      hoverBorder: "hover:border-sky-500/30",
    },
    rose: {
      iconBg: "bg-rose-500/10",
      iconColor: "text-rose-600 dark:text-rose-400",
      hoverBorder: "hover:border-rose-500/30",
    },
    amber: {
      iconBg: "bg-amber-500/10",
      iconColor: "text-amber-600 dark:text-amber-400",
      hoverBorder: "hover:border-amber-500/30",
    },
  };

  const h = highlights[highlight];

  return (
    <motion.div variants={fadeInUp}>
      <Card
        className={`group h-full border-zinc-200 bg-white/50 transition-all duration-300 hover:bg-white dark:border-zinc-800 dark:bg-zinc-900/50 dark:hover:bg-zinc-900 ${h.hoverBorder}`}
      >
        <CardContent className="p-6">
          <div
            className={`mb-4 flex h-12 w-12 items-center justify-center rounded-xl ${h.iconBg} transition-transform duration-300 group-hover:scale-110`}
          >
            <Icon className={`h-6 w-6 ${h.iconColor}`} />
          </div>
          <h3 className="mb-2 text-lg font-semibold text-zinc-900 dark:text-white">{title}</h3>
          <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{description}</p>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function FeaturesSection() {
  const features = [
    {
      icon: Mic,
      title: "Voice Intelligence",
      description:
        "Real-time speech-to-text transcription with emotional tone analysis and sentiment detection.",
      highlight: "emerald" as const,
    },
    {
      icon: FileText,
      title: "PDF Resume Parsing",
      description:
        "Automatic data extraction from candidate CVs with intelligent field mapping and validation.",
      highlight: "sky" as const,
    },
    {
      icon: Lock,
      title: "Privacy First",
      description:
        "Multi-tenant isolation, encrypted data storage, and GDPR-compliant handling. Enterprise-ready security.",
      highlight: "rose" as const,
    },
    {
      icon: Target,
      title: "Automated Scoring",
      description:
        "Calibrated 0-100 scoring based on job-specific criteria with detailed breakdown and recommendations.",
      highlight: "amber" as const,
    },
  ];

  return (
    <section className="relative py-24">
      <div className="absolute inset-0 grid-pattern opacity-30" />

      <div className="relative mx-auto max-w-7xl px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center"
        >
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-rose-500/20 bg-rose-500/10 px-4 py-2 text-sm text-rose-600 dark:text-rose-400">
            <Sparkles className="h-4 w-4" />
            Powerful Features
          </div>
          <h2 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-white sm:text-4xl md:text-5xl">
            Built for Modern Recruiting Teams
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-zinc-600 dark:text-zinc-400">
            Enterprise-grade features that scale with your hiring needs.
          </p>
        </motion.div>

        <motion.div
          variants={staggerContainer}
          initial="initial"
          whileInView="animate"
          viewport={{ once: true }}
          className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-4"
        >
          {features.map((feature) => (
            <FeatureCard key={feature.title} {...feature} />
          ))}
        </motion.div>
      </div>
    </section>
  );
}

function ContactSection() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    company: "",
    message: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    await new Promise((resolve) => setTimeout(resolve, 1000));

    setSubmitted(true);
    setIsSubmitting(false);
  };

  return (
    <section id="contact" className="relative py-24">
      <div className="absolute inset-0 gradient-mesh opacity-20" />

      <div className="relative mx-auto max-w-7xl px-6">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-600 dark:text-emerald-400">
              <Send className="h-4 w-4" />
              Get in Touch
            </div>
            <h2 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-white sm:text-4xl md:text-5xl">
              Ready to Transform
              <br />
              Your Hiring Process?
            </h2>
            <p className="mt-4 text-lg text-zinc-600 dark:text-zinc-400">
              Schedule a demo with our team and discover how AIHR can help you
              hire smarter, faster, and at scale.
            </p>

            <div className="mt-8 space-y-4">
              <div className="flex items-center gap-3 text-zinc-700 dark:text-zinc-300">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10">
                  <Sparkles className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                </div>
                <span>Free 14-day trial included</span>
              </div>
              <div className="flex items-center gap-3 text-zinc-700 dark:text-zinc-300">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-500/10">
                  <Lock className="h-5 w-5 text-sky-600 dark:text-sky-400" />
                </div>
                <span>Enterprise-grade security</span>
              </div>
              <div className="flex items-center gap-3 text-zinc-700 dark:text-zinc-300">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-500/10">
                  <Target className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                </div>
                <span>Dedicated onboarding support</span>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <Card className="border-zinc-200 bg-white/80 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900/80">
              <CardContent className="p-8">
                {submitted ? (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="py-8 text-center"
                  >
                    <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10">
                      <Sparkles className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <h3 className="text-xl font-semibold text-zinc-900 dark:text-white">
                      Thank You!
                    </h3>
                    <p className="mt-2 text-zinc-600 dark:text-zinc-400">
                      We&apos;ll be in touch within 24 hours.
                    </p>
                  </motion.div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-5">
                    <div className="grid gap-5 sm:grid-cols-2">
                      <div className="space-y-2">
                        <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                          Name
                        </label>
                        <Input
                          placeholder="John Doe"
                          value={formData.name}
                          onChange={(e) =>
                            setFormData({ ...formData, name: e.target.value })
                          }
                          required
                          className="border-zinc-300 bg-zinc-50/50 text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500/50 dark:border-zinc-700 dark:bg-zinc-800/50 dark:text-white dark:placeholder:text-zinc-500"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                          Work Email
                        </label>
                        <Input
                          type="email"
                          placeholder="john@company.com"
                          value={formData.email}
                          onChange={(e) =>
                            setFormData({ ...formData, email: e.target.value })
                          }
                          required
                          className="border-zinc-300 bg-zinc-50/50 text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500/50 dark:border-zinc-700 dark:bg-zinc-800/50 dark:text-white dark:placeholder:text-zinc-500"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                        Company
                      </label>
                      <Input
                        placeholder="Your Company"
                        value={formData.company}
                        onChange={(e) =>
                          setFormData({ ...formData, company: e.target.value })
                        }
                        required
                        className="border-zinc-300 bg-zinc-50/50 text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500/50 dark:border-zinc-700 dark:bg-zinc-800/50 dark:text-white dark:placeholder:text-zinc-500"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                        Message
                      </label>
                      <Textarea
                        placeholder="Tell us about your hiring needs..."
                        value={formData.message}
                        onChange={(e) =>
                          setFormData({ ...formData, message: e.target.value })
                        }
                        rows={4}
                        className="border-zinc-300 bg-zinc-50/50 text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500/50 dark:border-zinc-700 dark:bg-zinc-800/50 dark:text-white dark:placeholder:text-zinc-500"
                      />
                    </div>

                    <Button
                      type="submit"
                      size="lg"
                      disabled={isSubmitting}
                      className="w-full bg-emerald-600 text-base font-semibold text-white shadow-lg shadow-emerald-500/20 transition-all hover:bg-emerald-500 hover:shadow-emerald-500/30 disabled:opacity-50"
                    >
                      {isSubmitting ? (
                        <>
                          <motion.div
                            animate={{ rotate: 360 }}
                            transition={{
                              duration: 1,
                              repeat: Infinity,
                              ease: "linear",
                            }}
                            className="mr-2 h-4 w-4 rounded-full border-2 border-white/30 border-t-white"
                          />
                          Sending...
                        </>
                      ) : (
                        <>
                          Talk to Sales
                          <ArrowRight className="ml-2 h-5 w-5" />
                        </>
                      )}
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-zinc-200 bg-zinc-50 py-12 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mx-auto max-w-7xl px-6">
        <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-emerald-600">
              <Brain className="h-4 w-4 text-white" />
            </div>
            <span className="text-lg font-bold text-zinc-900 dark:text-white">AIHR</span>
          </div>

          <p className="text-sm text-zinc-500">
            © {new Date().getFullYear()} AIHR. All rights reserved.
          </p>

          <div className="flex items-center gap-6">
            <Link
              href="/login"
              className="text-sm text-zinc-600 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
            >
              Sign In
            </Link>
            <a
              href="#contact"
              className="text-sm text-zinc-600 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
            >
              Contact
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <Navigation />
      <HeroSection />
      <MagicLinkSection />
      <FeaturesSection />
      <ContactSection />
      <Footer />
    </main>
  );
}
