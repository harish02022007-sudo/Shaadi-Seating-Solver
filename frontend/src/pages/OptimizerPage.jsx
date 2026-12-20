import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  ShieldCheck,
  SlidersHorizontal,
  CheckCircle2,
  AlertTriangle,
  Users,
  Armchair,
  Accessibility,
  Flame,
  RotateCcw,
  Loader2,
  Map,
  RefreshCw,
  Clock,
  ThumbsUp,
  ThumbsDown,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { PageHeader } from '../components/ui/PageHeader';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Toggle } from '../components/ui/Toggle';

const WEIGHT_CONFIG = [
  { key: 'familyTogether', label: 'Family Members Together', desc: 'Reward placing relatives from the same family at fewer tables.', icon: Users },
  { key: 'grandparentsWarm', label: 'Elders in Warm Areas', desc: 'Strongly prioritize heated indoor seating for elderly guests.', icon: Flame },
  { key: 'friendsTogether', label: 'Friends & Mutual Side Proximity', desc: 'Group mutual friends and shared social circles together.', icon: Sparkles },
  { key: 'preferredZone', label: 'Preferred Table Zone', desc: 'Match guests and families with their preferred hall zone.', icon: Armchair },
  { key: 'stabilityPenalty', label: 'Movement Penalty (RSVP Re-opt)', desc: 'Preserve existing assignments during late RSVP re-optimization.', icon: ShieldCheck },
];

export function OptimizerPage() {
  const {
    activeEvent,
    stats,
    apiStatus,
    updateWeights,
    runOptimization,
    validateCurrentPlan,
    setActivePage,
  } = useApp();
  const { showToast } = useToast();

  const [weights, setWeights] = useState(activeEvent.defaultWeights);
  const [includePending, setIncludePending] = useState(true);
  const [solving, setSolving] = useState(false);
  const [solvingMode, setSolvingMode] = useState('optimize');
  const [result, setResult] = useState(null);
  const [prefTab, setPrefTab] = useState('satisfied');

  useEffect(() => {
    setWeights(activeEvent.defaultWeights);
    setResult(activeEvent.lastOptimization || null);
  }, [activeEvent.id, activeEvent.defaultWeights, activeEvent.lastOptimization]);

  const capacityOk = stats.totalCapacity >= (includePending ? stats.activeGuests : stats.confirmedGuests);
  const accessOk = stats.accessibleSeats >= stats.wheelchairGuests;
  const mandatoryFamilies = activeEvent.families.filter((f) => f.mustSitTogether).length;

  const handleSaveWeights = async () => {
    await updateWeights(weights);
    showToast({ type: 'success', title: 'Preference Weights Saved', message: 'Objective weights persisted for CP-SAT runs.' });
  };

  const handleResetWeights = async () => {
    const defaults = {
      familyTogether: 100,
      grandparentsWarm: 85,
      friendsTogether: 60,
      preferredZone: 45,
      stabilityPenalty: 50,
    };
    setWeights(defaults);
    await updateWeights(defaults);
    showToast({ type: 'info', title: 'Weights Reset', message: 'Restored recommended optimization weights.' });
  };

  const handleSolve = async (reoptimize = false) => {
    setSolving(true);
    setSolvingMode(reoptimize ? 'reoptimize' : 'optimize');
    try {
      const res = await runOptimization({ reoptimize, includePending, weights });
      setResult(res);
      if (res.status === 'OPTIMAL' || res.status === 'FEASIBLE') {
        showToast({
          type: 'success',
          title: `${res.status === 'OPTIMAL' ? 'Optimal' : 'Feasible'} Plan Generated`,
          message: `${res.satisfactionPct}% satisfaction in ${res.executionTimeMs} ms · Applied to floor plan.`,
        });
      } else {
        showToast({
          type: 'error',
          title: 'Optimization Infeasible',
          message: 'No valid arrangement exists. Review the diagnostics below.',
        });
      }
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Solver Unavailable',
        message: err.message || 'Start the FastAPI backend to execute OR-Tools CP-SAT.',
      });
    } finally {
      setSolving(false);
    }
  };

  const handleValidateOnly = async () => {
    try {
      const report = await validateCurrentPlan(includePending);
      setResult((prev) => ({
        ...(prev || {}),
        status: report.valid ? 'FEASIBLE' : 'INFEASIBLE',
        hardConstraintValidation: report,
        message: report.valid
          ? 'Current seating plan satisfies all hard constraints.'
          : `${report.totalViolations} hard-constraint violation(s) found.`,
      }));
      showToast({
        type: report.valid ? 'success' : 'warning',
        title: report.valid ? 'All Hard Constraints Valid' : 'Constraint Violations Found',
        message: `${report.totalViolations} violation(s) detected across current assignments.`,
      });
    } catch (err) {
      showToast({ type: 'error', title: 'Validation Failed', message: err.message });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Google OR-Tools CP-SAT"
        title="Seating Optimizer"
        subtitle="Mathematically optimize guest seating across hard accessibility/conflict constraints and weighted preferences."
        actions={
          <>
            <Button variant="secondary" size="sm" icon={ShieldCheck} onClick={handleValidateOnly} disabled={solving}>
              Validate Current
            </Button>
            <Button variant="secondary" size="sm" icon={RefreshCw} onClick={() => handleSolve(true)} disabled={solving}>
              Re-Optimize (Keep Seats)
            </Button>
            <Button variant="gold" size="sm" icon={solving ? Loader2 : Sparkles} onClick={() => handleSolve(false)} disabled={solving}>
              {solving && solvingMode === 'optimize' ? 'Solving CP-SAT...' : 'Generate Seating Plan'}
            </Button>
          </>
        }
      />

      {apiStatus !== 'connected' && (
        <Card className="bg-amber-50 border-amber-200 text-amber-900" padding="p-4">
          <p className="text-xs font-bold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            FastAPI backend is offline — start the Python API server (`uvicorn app.main:app --app-dir backend --port 8000`) to run the live CP-SAT solver.
          </p>
        </Card>
      )}

      {/* Hero Solve Control Banner */}
      <Card dark padding="p-6" className="border border-royal-400/30">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="dark" dot>CP-SAT Linear Integer Solver</Badge>
              <Badge variant="royal" size="xs">Scales to 400 Guests / 40 Tables</Badge>
            </div>
            <h2 className="font-serif text-2xl font-semibold text-white">
              {solving
                ? 'Solving mathematical constraint model...'
                : result?.status === 'OPTIMAL'
                ? 'Optimal Seating Arrangement Ready'
                : result?.status === 'FEASIBLE'
                ? 'Valid Feasible Arrangement Ready'
                : result?.status === 'INFEASIBLE'
                ? 'Infeasible Configuration Detected'
                : 'Ready to Optimize Wedding Seating'}
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              {result?.message ||
                'Every active guest is assigned exactly once without violating table capacities, wheelchair accessibility, conflict rules, or mandatory family groupings.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="w-56">
              <Toggle
                label="Include Pending RSVPs"
                description="Seat pending guests proactively"
                checked={includePending}
                onChange={setIncludePending}
              />
            </div>
            <Button
              variant="gold"
              size="lg"
              icon={solving ? Loader2 : Sparkles}
              disabled={solving}
              onClick={() => handleSolve(false)}
            >
              {solving ? 'Optimizing...' : 'Generate Seating Plan'}
            </Button>
          </div>
        </div>
      </Card>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Guests to Seat', value: includePending ? stats.activeGuests : stats.confirmedGuests, icon: Users, tone: 'text-royal-600 bg-soft-lavender' },
          { label: 'Total Seats', value: stats.totalCapacity, icon: Armchair, tone: 'text-champagne-700 bg-champagne-100' },
          { label: 'Wheelchair Seats', value: `${stats.wheelchairGuests}/${stats.accessibleSeats}`, icon: Accessibility, tone: 'text-sky-600 bg-sky-50' },
          { label: 'Conflict Pairs', value: stats.conflictCount, icon: AlertTriangle, tone: 'text-rose-600 bg-rose-50' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} glass padding="p-4" className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.tone}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-navy-500">{item.label}</p>
                <p className="text-xl font-bold text-navy-900 tabular-nums">{item.value}</p>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Live Optimization Result Panel */}
      {result && (
        <div className="space-y-5">
          {result.status === 'OPTIMAL' || result.status === 'FEASIBLE' ? (
            <Card gradientBorder>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-royal-100">
                <div className="flex items-center gap-3">
                  <Badge variant="success" dot>{result.status}</Badge>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-600 tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-royal-500" />
                    {result.executionTimeMs} ms
                  </span>
                </div>
                <Button size="sm" icon={Map} onClick={() => setActivePage('floorplan')}>
                  View on Floor Plan
                </Button>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
                <div className="rounded-xl bg-soft-lavender/50 p-3.5">
                  <p className="text-[11px] font-semibold text-navy-500">Satisfaction Score</p>
                  <p className="text-2xl font-bold text-royal-700 tabular-nums">{result.satisfactionPct ?? 0}%</p>
                </div>
                <div className="rounded-xl bg-cream p-3.5">
                  <p className="text-[11px] font-semibold text-navy-500">Weighted Objective</p>
                  <p className="text-2xl font-bold text-navy-900 tabular-nums">
                    {result.totalScore ?? 0}
                    <span className="text-xs font-medium text-navy-400">/{result.maxPossibleScore ?? 0}</span>
                  </p>
                </div>
                <div className="rounded-xl bg-emerald-50/70 p-3.5">
                  <p className="text-[11px] font-semibold text-emerald-700">Seats Preserved</p>
                  <p className="text-2xl font-bold text-emerald-800 tabular-nums">{result.preservedCount ?? 0}</p>
                </div>
                <div className="rounded-xl bg-amber-50/70 p-3.5">
                  <p className="text-[11px] font-semibold text-amber-700">Guests Moved</p>
                  <p className="text-2xl font-bold text-amber-800 tabular-nums">{result.movedCount ?? 0}</p>
                </div>
              </div>

              {/* Independent Hard-Constraint Validation */}
              {result.hardConstraintValidation && (
                <div className="mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {result.hardConstraintValidation.checks.map((chk) => (
                    <div
                      key={chk.name}
                      className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
                        chk.passed ? 'bg-emerald-50/60 border-emerald-200' : 'bg-rose-50 border-rose-200'
                      }`}
                    >
                      {chk.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className="font-bold text-navy-900">{chk.name}</p>
                        <p className="text-navy-600 mt-0.5">{chk.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Satisfied / Unsatisfied Preferences */}
              {(result.satisfiedPreferences?.length > 0 || result.unsatisfiedPreferences?.length > 0) && (
                <div className="mt-5 pt-4 border-t border-royal-100">
                  <div className="flex items-center gap-2 mb-3">
                    <button
                      type="button"
                      onClick={() => setPrefTab('satisfied')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                        prefTab === 'satisfied'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-navy-600 border-royal-100'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      Satisfied ({result.satisfiedPreferences?.length || 0})
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrefTab('unsatisfied')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                        prefTab === 'unsatisfied'
                          ? 'bg-amber-500 text-white border-amber-500'
                          : 'bg-white text-navy-600 border-royal-100'
                      }`}
                    >
                      <ThumbsDown className="w-3.5 h-3.5" />
                      Unsatisfied ({result.unsatisfiedPreferences?.length || 0})
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                    {(prefTab === 'satisfied'
                      ? result.satisfiedPreferences || []
                      : result.unsatisfiedPreferences || []
                    ).map((pref, i) => (
                      <div key={`${pref.label}-${i}`} className="px-3 py-2 rounded-xl bg-cream/60 border border-royal-100 text-xs flex justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-navy-900 truncate">{pref.label}</p>
                          <p className="text-[11px] text-navy-500 truncate">{pref.detail}</p>
                        </div>
                        <Badge variant={pref.satisfied ? 'success' : 'warning'} size="xs">
                          w:{pref.weight}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          ) : (
            /* Infeasibility Diagnostics Card */
            <Card className="bg-rose-50/70 border-rose-200">
              <CardHeader
                icon={AlertTriangle}
                title="Why This Configuration Is Infeasible"
                subtitle="No invalid seating plan was saved. Address these bottlenecks and re-run."
              />
              <div className="space-y-3">
                {(result.diagnostics || []).map((d, i) => (
                  <div key={`${d.code}-${i}`} className="p-4 rounded-xl bg-white border border-rose-200 text-xs space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant={d.severity === 'error' ? 'danger' : 'warning'} size="xs">{d.code}</Badge>
                      <p className="font-bold text-navy-900">{d.title}</p>
                    </div>
                    <p className="text-navy-600">{d.detail}</p>
                    <p className="text-royal-700 font-semibold">Suggested fix: {d.suggestion}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Hard Constraints Readiness */}
        <Card>
          <CardHeader
            icon={ShieldCheck}
            title="Hard Constraints (Never Violated)"
            subtitle="Mathematical feasibility rules enforced by CP-SAT"
          />
          <div className="space-y-3">
            {[
              { title: 'Sufficient Total Table Capacity', detail: `${stats.totalCapacity} seats available`, ok: capacityOk },
              { title: 'Wheelchair-Accessible Seating', detail: `${stats.accessibleSeats} accessible seats for ${stats.wheelchairGuests} wheelchair guests`, ok: accessOk },
              { title: 'Conflict Separation Rules', detail: `${stats.conflictCount} incompatible pair(s) forced onto separate tables`, ok: true },
              { title: 'Mandatory Family Proximity', detail: `${mandatoryFamilies} family group(s) marked "Must Sit Together"`, ok: true },
              { title: 'Exactly-One Valid Assignment', detail: 'Zero duplicates and zero nonexistent tables guaranteed.', ok: true },
            ].map((rule) => (
              <div
                key={rule.title}
                className={`p-3.5 rounded-xl border flex items-start gap-3 ${
                  rule.ok ? 'bg-emerald-50/60 border-emerald-200/70' : 'bg-rose-50/80 border-rose-200'
                }`}
              >
                {rule.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
                )}
                <div>
                  <p className="text-xs font-bold text-navy-900">{rule.title}</p>
                  <p className="text-[11px] text-navy-600 mt-0.5">{rule.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Soft Constraint Weights */}
        <Card gradientBorder>
          <CardHeader
            icon={SlidersHorizontal}
            title="Soft Constraint Weights"
            subtitle="Tune objective priorities and save to backend"
            action={
              <div className="flex items-center gap-1.5">
                <Button variant="ghost" size="xs" icon={RotateCcw} onClick={handleResetWeights}>
                  Reset
                </Button>
                <Button size="xs" onClick={handleSaveWeights}>
                  Save Weights
                </Button>
              </div>
            }
          />
          <div className="space-y-4">
            {WEIGHT_CONFIG.map((cfg) => {
              const Icon = cfg.icon;
              const val = weights[cfg.key] ?? 50;
              return (
                <div key={cfg.key} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon className="w-3.5 h-3.5 text-royal-600 shrink-0" />
                      <span className="text-xs font-bold text-navy-900 truncate">{cfg.label}</span>
                    </div>
                    <Badge variant="royal" size="xs" className="tabular-nums">
                      Weight: {val}
                    </Badge>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={val}
                    onChange={(e) => setWeights((w) => ({ ...w, [cfg.key]: Number(e.target.value) }))}
                    className="w-full accent-royal-500 cursor-pointer"
                  />
                  <p className="text-[11px] text-navy-400">{cfg.desc}</p>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
