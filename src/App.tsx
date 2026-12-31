import { Mark } from "./brand/Mark";
import { COMPANY_NAME, PRODUCT_NAME } from "./brand/brand";
import { HashRouter, Routes, Route, Link, Navigate, useLocation, useParams } from "react-router-dom";
import CardList from "./pages/CardList";
import CardDetail from "./pages/CardDetail";
import CertView from "./pages/CertView";
import Intake from "./pages/Intake";
import IntakeByCert from "./pages/IntakeByCert";
import Copies from "./pages/Copies";
import CopyReview from "./pages/CopyReview";
import RepeatSlabs from "./pages/RepeatSlabs";

import Factory from "./pages/Factory";
import ReviewHistory from "./pages/ReviewHistory";
import References from "./pages/References";
import GoldenSet from "./pages/GoldenSet";
import PhotoCheck from "./pages/PhotoCheck";
import Templates from "./pages/Templates";
import FrameTemplates from "./pages/FrameTemplates";
import TemplateView from "./pages/TemplateView";
import TemplatesHome, { TemplatesSet } from "./pages/TemplatesHome";
import TemplateCopyCheck from "./pages/TemplateCopyCheck";
import TemplateFamilies from "./pages/TemplateFamilies";
import { FactoryShell } from "./components/FactoryNav";
import Scans from "./pages/Scans";
import { BatchScans, BatchView } from "./pages/BatchScans";
import QuickScan from "./pages/QuickScan";
import RawCopies from "./pages/RawCopies";
import AutoActions from "./pages/AutoActions";
import ReviewPriority from "./pages/ReviewPriority";
import Games from "./pages/analytics/Games";
import Sets from "./pages/analytics/Sets";
import SetCards from "./pages/analytics/SetCards";
import CardAnalytics from "./pages/analytics/CardAnalytics";
import Settings from "./pages/Settings";
import { GraderReportPage, GraderReportsIndex } from "./pages/GraderReports";
import Completion from "./pages/Completion";
import AccountButton from "./components/AccountButton";
import AISessionBanner from "./components/AISessionBanner";
import AIRecords from "./pages/AIRecords";
import Developer from "./pages/Developer";
import GraderAnalytics from "./pages/GraderAnalytics";
import ListingVsScan from "./pages/ListingVsScan";
import PairView from "./pages/PairView";

// Tabs: Analytics (cards and their copies), Pre-grading factory (the pipeline
// and its review queues), Grader analytics (centering vs grade odds), Developer (architecture).
const TABS: { label: string; to: string; match: (p: string) => boolean; soon?: boolean }[] = [
  { label: "Analytics", to: "/", match: (p) => p === "/" || p.startsWith("/games") || p.startsWith("/sets") || p.startsWith("/cards") || p.startsWith("/certs") || p.startsWith("/intake") },
  { label: "Pre-grading factory", to: "/factory", match: (p) => p.startsWith("/factory") || p.startsWith("/copies") || p.startsWith("/golden-set") || p.startsWith("/photo-check") },
  { label: "Templates", to: "/templates", match: (p) => p.startsWith("/templates") },
  { label: "Grader analytics", to: "/grader-analytics", match: (p) => p.startsWith("/grader-analytics") },
  { label: "Developer", to: "/developer", match: (p) => p.startsWith("/developer") },
  { label: "Settings", to: "/settings", match: (p) => p.startsWith("/settings") },
];

function Header() {
  const { pathname } = useLocation();
  return (
    <header className="border-b border-border">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 sm:px-6 pt-4">
        <Link to="/" className="flex items-center gap-2 shrink-0 self-center" title={`${PRODUCT_NAME} · ${COMPANY_NAME}`}>
          <Mark height={32} />
          <span className="flex flex-col leading-none">
            <span className="font-bold text-white tracking-tight text-sm">{PRODUCT_NAME}</span>
            <span className="mt-0.5 text-[8px] font-semibold tracking-[0.2em] text-muted uppercase">{COMPANY_NAME}</span>
          </span>
        </Link>
        <span className="text-muted text-xs hidden sm:inline">pre-grading dataset</span>
        <AccountButton className="ml-auto" />
        <a
          href="https://github.com/FG-CollectLabs/grading-predictor-frontend"
          target="_blank"
          rel="noreferrer"
          className="text-xs text-muted hover:text-accent transition-colors hidden sm:inline"
        >
          github
        </a>
      </div>
      <nav className="flex flex-wrap gap-x-1 px-4 sm:px-6 mt-3">
        {TABS.map((t) =>
          t.soon ? (
            <span key={t.label} className="px-3 py-2 text-xs text-border cursor-default" title="planned">
              {t.label} <span className="text-[9px]">soon</span>
            </span>
          ) : (
            <Link
              key={t.label}
              to={t.to}
              className={`px-3 py-2 text-xs border-b-2 -mb-px transition-colors ${
                t.match(pathname) ? "text-accent border-accent" : "text-muted border-transparent hover:text-[#e6edf3]"
              }`}
            >
              {t.label}
            </Link>
          ),
        )}
      </nav>
    </header>
  );
}

// a redirect that keeps the ?query (old template links: ?card=…)
function KeepQuery({ to }: { to: string }) {
  const { search } = useLocation();
  return <Navigate to={`${to}${search}`} replace />;
}

function CertRedirect() {
  const { id } = useParams<{ id: string }>();
  return <Navigate to={`/copies/${id}`} replace />;
}

export default function App() {
  return (
    <HashRouter>
      <div className="min-h-screen bg-bg text-[#e6edf3] font-mono text-sm">
        <Header />
        <AISessionBanner />
        <main className="px-6 py-6">
          <Routes>
            <Route path="/" element={<Games />} />
            <Route path="/games/:game" element={<Sets />} />
            <Route path="/sets/:code" element={<SetCards />} />
            <Route path="/cards/:id" element={<CardAnalytics />} />
            <Route path="/cards/:id/legacy" element={<CardDetail />} />
            <Route path="/cards" element={<CardList />} />
            {/* adding a copy now starts from its card's page */}
            <Route path="/certs/new" element={<Navigate to="/" replace />} />
            <Route path="/intake" element={<Intake />} />
            <Route path="/intake/by-cert" element={<IntakeByCert />} />
            {/* a copy's page is the factory review (validate / adjust each step) */}
            <Route path="/certs/:id" element={<CertRedirect />} />
            <Route path="/certs/:id/legacy" element={<CertView />} />
            <Route path="/factory" element={<FactoryShell><Factory /></FactoryShell>} />
            <Route path="/factory/history" element={<FactoryShell><ReviewHistory /></FactoryShell>} />
            <Route path="/factory/references" element={<FactoryShell><References /></FactoryShell>} />
            <Route path="/golden-set" element={<FactoryShell><GoldenSet /></FactoryShell>} />
            <Route path="/photo-check" element={<FactoryShell><PhotoCheck /></FactoryShell>} />
            <Route path="/factory/duplicates" element={<FactoryShell><RepeatSlabs /></FactoryShell>} />
            <Route path="/templates" element={<TemplatesHome />} />
            <Route path="/templates/set/:game/:code" element={<TemplatesSet />} />
            <Route path="/templates/frame" element={<FrameTemplates />} />
            <Route path="/templates/view/:cardId" element={<TemplateView />} />
            <Route path="/templates/queue" element={<Templates />} />
            <Route path="/templates/families" element={<TemplateFamilies />} />
            <Route path="/templates/copy-check" element={<TemplateCopyCheck />} />
            {/* old addresses */}
            <Route path="/factory/templates" element={<KeepQuery to="/templates/queue" />} />
            <Route path="/factory/templates/frame" element={<KeepQuery to="/templates/frame" />} />
            <Route path="/factory/scans" element={<FactoryShell><Scans /></FactoryShell>} />
            <Route path="/factory/quick" element={<FactoryShell><QuickScan /></FactoryShell>} />
            <Route path="/factory/batch" element={<FactoryShell><BatchScans /></FactoryShell>} />
            <Route path="/factory/batch/:id" element={<FactoryShell><BatchView /></FactoryShell>} />
            <Route path="/factory/raw" element={<FactoryShell><RawCopies /></FactoryShell>} />
            <Route path="/factory/auto" element={<FactoryShell><AutoActions /></FactoryShell>} />
            <Route path="/factory/priority" element={<FactoryShell><ReviewPriority /></FactoryShell>} />
            <Route path="/copies" element={<Copies />} />
            <Route path="/copies/:id" element={<CopyReview />} />
            <Route path="/grader-analytics" element={<GraderAnalytics />} />
            <Route path="/grader-analytics/listing-vs-scan" element={<ListingVsScan />} />
            <Route path="/grader-analytics/photo-error" element={<Navigate to="/grader-analytics/listing-vs-scan" replace />} />
            <Route path="/pairs/:id" element={<PairView />} />
            <Route path="/grader-analytics/reports" element={<GraderReportsIndex />} />
            <Route path="/grader-analytics/completion" element={<Completion />} />
            <Route path="/grader-analytics/reports/:scope" element={<GraderReportPage />} />
            <Route path="/developer" element={<Developer />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/settings/ai-records" element={<AIRecords />} />
          </Routes>
        </main>
      </div>
    </HashRouter>
  );
}
