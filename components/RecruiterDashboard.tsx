"use client";

import { Search, TrendingUp, User } from "lucide-react";
import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type CandidateStatus = "Completed" | "In Progress" | "Failed";

type Candidate = {
  id: string;
  name: string;
  role: string;
  score: number;
  status: CandidateStatus;
};

const candidates: Candidate[] = [
  { id: "c1", name: "Aylin Demir", role: "Senior Frontend Engineer", score: 91, status: "Completed" },
  { id: "c2", name: "Mert Kaya", role: "Product Manager", score: 76, status: "In Progress" },
  { id: "c3", name: "Selin Aras", role: "Data Analyst", score: 48, status: "Failed" },
  { id: "c4", name: "Emre Yilmaz", role: "Senior Frontend Engineer", score: 84, status: "Completed" },
  { id: "c5", name: "Derya Sen", role: "Product Manager", score: 67, status: "Completed" },
];

const uniqueRoles = Array.from(new Set(candidates.map((candidate) => candidate.role)));

function scoreColor(score: number) {
  if (score > 80) return "bg-emerald-500";
  if (score >= 50) return "bg-amber-500";
  return "bg-red-500";
}

function statusBadgeVariant(status: CandidateStatus): "default" | "secondary" | "destructive" {
  if (status === "Completed") return "default";
  if (status === "In Progress") return "secondary";
  return "destructive";
}

export function RecruiterDashboard() {
  const [query, setQuery] = React.useState("");
  const [selectedRole, setSelectedRole] = React.useState<string>("all");

  const filteredCandidates = React.useMemo(() => {
    return candidates.filter((candidate) => {
      const matchesQuery = candidate.name.toLowerCase().includes(query.trim().toLowerCase());
      const matchesRole = selectedRole === "all" || candidate.role === selectedRole;
      return matchesQuery && matchesRole;
    });
  }, [query, selectedRole]);

  const totalInterviews = candidates.length;
  const topTalentFound = candidates.filter((candidate) => candidate.score > 80).length;
  const avgMatchScore = Math.round(
    candidates.reduce((sum, candidate) => sum + candidate.score, 0) / candidates.length,
  );

  return (
    <section className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 md:px-6">
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Interviews</CardTitle>
          </CardHeader>
          <CardContent className="flex items-end justify-between">
            <p className="text-3xl font-semibold tracking-tight">{totalInterviews}</p>
            <User className="h-5 w-5 text-primary" aria-hidden="true" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">Top Talent Found</CardTitle>
          </CardHeader>
          <CardContent className="flex items-end justify-between">
            <p className="text-3xl font-semibold tracking-tight">{topTalentFound}</p>
            <TrendingUp className="h-5 w-5 text-primary" aria-hidden="true" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">Avg. Match Score</CardTitle>
          </CardHeader>
          <CardContent className="flex items-end justify-between">
            <p className="text-3xl font-semibold tracking-tight">{avgMatchScore}%</p>
            <Badge variant="secondary">{avgMatchScore > 80 ? "Excellent" : "Stable"}</Badge>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="space-y-4">
          <CardTitle className="text-xl">Candidate Pipeline</CardTitle>

          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative w-full md:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search candidate names..."
                className="pl-9"
                aria-label="Search candidates by name"
              />
            </div>

            <Select value={selectedRole} onValueChange={setSelectedRole}>
              <SelectTrigger className="w-full md:w-[260px]" aria-label="Filter candidates by role">
                <SelectValue placeholder="Filter by role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                {uniqueRoles.map((role) => (
                  <SelectItem key={role} value={role}>
                    {role}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Candidate Name</TableHead>
                <TableHead>Applied Role</TableHead>
                <TableHead>AI Match Score</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCandidates.map((candidate) => (
                <TableRow key={candidate.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-muted text-xs font-semibold">
                        {candidate.name
                          .split(" ")
                          .slice(0, 2)
                          .map((part) => part[0])
                          .join("")}
                      </div>
                      <span className="font-medium">{candidate.name}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{candidate.role}</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex min-w-[180px] items-center gap-3">
                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={`h-full ${scoreColor(candidate.score)}`}
                          style={{ width: `${candidate.score}%` }}
                          aria-hidden="true"
                        />
                      </div>
                      <span className="text-xs font-semibold text-muted-foreground">
                        {candidate.score}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusBadgeVariant(candidate.status)}>{candidate.status}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline">
                      View Full Report
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {filteredCandidates.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No candidates match your current filters.
            </div>
          ) : null}
        </CardContent>
      </Card>
    </section>
  );
}
