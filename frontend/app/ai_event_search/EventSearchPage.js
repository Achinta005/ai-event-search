"use client";
import { useState, useEffect, useRef } from "react";
import { useAuth } from "../context/authContext";
import { useRouter } from "next/navigation";
import useApi from "../services/authService";
import {
  Search,
  Loader2,
  AlertCircle,
  Check,
  X,
  LogOut,
  Sparkles,
  Zap,
  Database,
  Brain,
  FileText,
  ChevronDown,
  ChevronUp,
  Table as TableIcon,
} from "lucide-react";

export default function EventSearchPage() {
  const {
    accessToken,
    setAccessToken,
    setIsAuthenticated,
    isAuthenticated,
    isAuthLoading,
  } = useAuth();
  const router = useRouter();
  const apiFetch = useApi();

  const [query, setQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [streamStatus, setStreamStatus] = useState("idle");
  const [results, setResults] = useState([]);
  const [error, setError] = useState(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const [searchId, setSearchId] = useState(null);
  const [currentPhase, setCurrentPhase] = useState(null);
  const [phaseMessage, setPhaseMessage] = useState("");
  const [interpretation, setInterpretation] = useState(null);
  const [databaseResults, setDatabaseResults] = useState(null);
  const [summary, setSummary] = useState(null);
  const [finalData, setFinalData] = useState(null);

  // NEW: Collapsed state for each database section
  const [collapsedSections, setCollapsedSections] = useState({});

  const abortControllerRef = useRef(null);

  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isAuthenticated, isAuthLoading, router]);

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  const handleLogout = async () => {
    setIsLoggingOut(true);

    try {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      const response = await apiFetch(
        `${process.env.NEXT_PUBLIC_SERVER_URL}/auth/logout`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) {
        throw new Error("Logout failed");
      }

      setAccessToken(null);
      setIsAuthenticated(false);
      setResults([]);
      setStreamStatus("idle");
      setError(null);

      router.push("/login");
    } catch (err) {
      console.error("Logout error:", err);
      setError("Failed to logout. Please try again.");
      setIsLoggingOut(false);
    }
  };

  const processStream = async (response, abortController) => {
    setStreamStatus("streaming");
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          setStreamStatus("complete");
          setIsSearching(false);
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.startsWith("event:")) {
            continue;
          }

          if (line.startsWith("data:")) {
            try {
              const data = JSON.parse(line.slice(5).trim());

              if (data.searchId) {
                setSearchId(data.searchId);
              } else if (data.phase) {
                setCurrentPhase(data.phase);
                setPhaseMessage(data.message);
              } else if (data.structuredQuery) {
                setInterpretation(data);
              } else if (data.results && data.totalRecords !== undefined) {
                setDatabaseResults(data);
              } else if (data.summary) {
                setSummary(data);
              } else if (data.rawData) {
                setFinalData(data.rawData);
                setResults(data.rawData);
              } else if (data.message === "Search complete") {
                setStreamStatus("complete");
                setIsSearching(false);
              } else if (data.message && data.phase === "error") {
                setError(data.message);
                setStreamStatus("error");
              }
            } catch (err) {
              console.error("Failed to parse SSE data:", err);
            }
          }
        }
      }
    } catch (err) {
      if (err.name === "AbortError") {
        return;
      }
      throw err;
    }
  };

  const handleSearch = async (e) => {
    e?.preventDefault();

    if (!query.trim()) {
      setError("Please enter a search query");
      return;
    }

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    setResults([]);
    setError(null);
    setIsSearching(true);
    setStreamStatus("connecting");
    setSearchId(null);
    setCurrentPhase(null);
    setPhaseMessage("");
    setInterpretation(null);
    setDatabaseResults(null);
    setSummary(null);
    setFinalData(null);
    setCollapsedSections({});

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    try {
      const response = await apiFetch(
        `${process.env.NEXT_PUBLIC_SERVER_URL}/search?query=${encodeURIComponent(query)}`,
        {
          method: "GET",
          headers: {
            Accept: "text/event-stream",
          },
          signal: abortController.signal,
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      await processStream(response, abortController);
      abortControllerRef.current = null;
    } catch (err) {
      if (err.name === "AbortError") {
        return;
      }

      if (err.message === "Session expired") {
        setError("Your session has expired. Please login again.");
        setIsAuthenticated(false);
        setAccessToken(null);
        router.push("/login");
        return;
      }

      setError(err.message || "Failed to fetch search results");
      setStreamStatus("error");
      setIsSearching(false);
      abortControllerRef.current = null;
    }
  };

  // NEW: Group data by database
  const groupDataByDatabase = (data) => {
    if (!data) return {};

    const grouped = {};
    data.forEach((source) => {
      const dbName = source.database || "Unknown";
      if (!grouped[dbName]) {
        grouped[dbName] = {
          database: dbName,
          sources: [],
          totalCount: 0,
        };
      }
      grouped[dbName].sources.push(source);
      grouped[dbName].totalCount += source.count || 0;
    });

    return grouped;
  };

  // NEW: Extract table headers from data
  const getTableHeaders = (records) => {
    if (!records || records.length === 0) return [];
    
    const allKeys = new Set();
    records.forEach(record => {
      Object.keys(record).forEach(key => allKeys.add(key));
    });
    
    return Array.from(allKeys);
  };

  // NEW: Format cell value
  const formatCellValue = (value) => {
    if (value === null || value === undefined) return "-";
    if (typeof value === "object") return JSON.stringify(value);
    if (typeof value === "boolean") return value ? "✓" : "✗";
    return String(value);
  };

  // NEW: Toggle section collapse
  const toggleSection = (dbName) => {
    setCollapsedSections(prev => ({
      ...prev,
      [dbName]: !prev[dbName]
    }));
  };

  const groupedData = groupDataByDatabase(finalData);

  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-purple-500/20 rounded-full blur-3xl animate-pulse"></div>
          <div
            className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-pink-500/20 rounded-full blur-3xl animate-pulse"
            style={{ animationDelay: "1s" }}
          ></div>
        </div>

        <div className="relative z-10 text-center">
          <Sparkles className="w-16 h-16 text-yellow-400 animate-bounce mx-auto mb-4" />
          <h2 className="text-2xl md:text-3xl font-bold text-white mb-4">
            Verifying Your Session
          </h2>
          <div className="w-64 h-1 bg-white/10 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-purple-500 to-pink-500 animate-pulse"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-4 md:p-8 relative overflow-hidden">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-purple-500/20 rounded-full blur-3xl animate-pulse"></div>
        <div
          className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-pink-500/20 rounded-full blur-3xl animate-pulse"
          style={{ animationDelay: "1s" }}
        ></div>
      </div>

      <div className="max-w-7xl mx-auto relative z-10">
        <div className="flex items-center justify-between mb-8">
          <div className="text-center flex-1">
            <div className="inline-flex items-center gap-3 mb-3">
              <Sparkles className="w-8 h-8 text-yellow-400" />
              <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-white via-purple-200 to-pink-200 bg-clip-text text-transparent">
                AI-Powered Search
              </h1>
            </div>
            <p className="text-purple-200 text-lg">
              Natural language database queries powered by AI
            </p>
          </div>
          <button
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="px-4 py-3 bg-gradient-to-r from-red-600 to-pink-600 text-white font-semibold rounded-xl hover:from-red-700 hover:to-pink-700 transition-all hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 whitespace-nowrap"
          >
            {isLoggingOut ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Logging out...
              </>
            ) : (
              <>
                <LogOut className="w-5 h-5" />
                Sign Out
              </>
            )}
          </button>
        </div>

        {/* Search Box */}
        <div className="bg-white/10 backdrop-blur-lg rounded-3xl p-8 border border-white/20 shadow-2xl mb-8">
          <div className="flex flex-col md:flex-row gap-3 mb-6">
            <div className="flex-1 relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-purple-400" />
              <input
                type="text"
                placeholder="Ask anything... (e.g., 'give all user info from all databases')"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                disabled={isSearching}
                className="w-full pl-12 pr-4 py-4 bg-white/5 border-2 border-white/20 rounded-xl text-white placeholder-purple-300/50 focus:outline-none focus:border-purple-500 focus:bg-white/10 transition-all disabled:opacity-50"
              />
            </div>
            <button
              onClick={handleSearch}
              disabled={isSearching || !query.trim()}
              className="px-8 py-4 bg-gradient-to-r from-blue-600 to-purple-600 text-white font-bold rounded-xl hover:from-blue-700 hover:to-purple-700 transition-all hover:shadow-lg disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isSearching ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Searching...
                </>
              ) : (
                <>
                  <Search className="w-5 h-5" />
                  Search
                </>
              )}
            </button>
          </div>

          {/* Status Bar */}
          <div
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition ${
              streamStatus === "idle"
                ? "bg-white/10 text-purple-200 border border-white/20"
                : streamStatus === "connecting"
                ? "bg-yellow-500/20 text-yellow-200 border border-yellow-500/50"
                : streamStatus === "streaming"
                ? "bg-blue-500/20 text-blue-200 border border-blue-500/50"
                : streamStatus === "complete"
                ? "bg-green-500/20 text-green-200 border border-green-500/50"
                : "bg-red-500/20 text-red-200 border border-red-500/50"
            }`}
          >
            {(streamStatus === "streaming" || streamStatus === "connecting") && (
              <Loader2 className="w-4 h-4 animate-spin" />
            )}
            {streamStatus === "complete" && <Check className="w-4 h-4" />}
            {streamStatus === "error" && <X className="w-4 h-4" />}
            <span>
              {streamStatus === "idle" && "Ready to search"}
              {streamStatus === "connecting" && "Connecting to AI..."}
              {streamStatus === "streaming" && (phaseMessage || "Processing...")}
              {streamStatus === "complete" && "Search complete"}
              {streamStatus === "error" && "Connection error"}
            </span>
          </div>
        </div>

        {/* Error Display */}
        {error && (
          <div className="bg-red-500/20 border border-red-500/50 rounded-2xl p-4 mb-8 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
            <p className="text-red-200">{error}</p>
          </div>
        )}

        {/* Pipeline Status Cards */}
        {(interpretation || databaseResults || summary) && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            {interpretation && (
              <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 border border-purple-500/50">
                <div className="flex items-center gap-3 mb-4">
                  <Brain className="w-6 h-6 text-purple-400" />
                  <h3 className="text-lg font-bold text-white">AI Interpretation</h3>
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-purple-300">Type:</span>
                    <span className="text-white font-semibold">{interpretation.queryType}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-purple-300">Target:</span>
                    <span className="text-white font-semibold">{interpretation.targetEntity}</span>
                  </div>
                  {interpretation.queryCount && (
                    <div className="flex justify-between">
                      <span className="text-purple-300">Queries:</span>
                      <span className="text-white font-semibold">{interpretation.queryCount}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {databaseResults && (
              <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 border border-blue-500/50">
                <div className="flex items-center gap-3 mb-4">
                  <Database className="w-6 h-6 text-blue-400" />
                  <h3 className="text-lg font-bold text-white">Database Query</h3>
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-blue-300">Total Records:</span>
                    <span className="text-white font-semibold">{databaseResults.totalRecords}</span>
                  </div>
                  {databaseResults.results?.slice(0, 3).map((result, idx) => (
                    <div key={idx} className="flex justify-between">
                      <span className="text-blue-300">{result.database || result.source}:</span>
                      <span className="text-white font-semibold">{result.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {summary && (
              <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6 border border-green-500/50">
                <div className="flex items-center gap-3 mb-4">
                  <FileText className="w-6 h-6 text-green-400" />
                  <h3 className="text-lg font-bold text-white">AI Summary</h3>
                </div>
                <p className="text-sm text-green-200 leading-relaxed line-clamp-4">
                  {summary.summary}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Results Display - Grouped by Database */}
        <div className="bg-white/10 backdrop-blur-lg rounded-3xl p-8 border border-white/20 shadow-2xl">
          <div className="flex justify-between items-center mb-8 pb-6 border-b border-white/20">
            <h2 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-white via-purple-200 to-pink-200 bg-clip-text text-transparent">
              {finalData ? finalData.reduce((sum, d) => sum + d.count, 0) : 0} Records Found
            </h2>
            {isSearching && (
              <span className="px-4 py-2 bg-gradient-to-r from-blue-500 to-purple-500 text-white text-sm font-bold rounded-full animate-pulse">
                ● Live Streaming
              </span>
            )}
          </div>

          {!finalData || finalData.length === 0 ? (
            <div className="text-center py-20">
              <div className="bg-purple-500/20 w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6 border border-purple-500/50">
                <Search className="w-12 h-12 text-purple-300" />
              </div>
              <h3 className="text-2xl font-bold text-white mb-3">No results yet</h3>
              <p className="text-purple-200 text-lg">
                Enter a search query to discover data across your databases
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {Object.entries(groupedData).map(([dbName, dbData]) => (
                <div
                  key={dbName}
                  className="bg-white/5 border border-white/20 rounded-2xl overflow-hidden"
                >
                  {/* Database Header */}
                  <button
                    onClick={() => toggleSection(dbName)}
                    className="w-full flex items-center justify-between p-6 hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <Database className="w-6 h-6 text-purple-400" />
                      <div className="text-left">
                        <h3 className="text-xl font-bold text-white">{dbName}</h3>
                        <p className="text-sm text-purple-300">
                          {dbData.totalCount} records from {dbData.sources.length} source(s)
                        </p>
                      </div>
                    </div>
                    {collapsedSections[dbName] ? (
                      <ChevronDown className="w-5 h-5 text-purple-400" />
                    ) : (
                      <ChevronUp className="w-5 h-5 text-purple-400" />
                    )}
                  </button>

                  {/* Database Content */}
                  {!collapsedSections[dbName] && (
                    <div className="px-6 pb-6 space-y-6">
                      {dbData.sources.map((source, sourceIdx) => (
                        <div key={sourceIdx} className="space-y-3">
                          {/* Source Info */}
                          <div className="flex items-center gap-2 text-sm">
                            <TableIcon className="w-4 h-4 text-blue-400" />
                            <span className="text-blue-300">
                              {source.collection || source.table || "Unknown"}
                            </span>
                            <span className="text-purple-300">•</span>
                            <span className="text-purple-300">
                              {source.count} records
                            </span>
                            <span className="text-purple-300">•</span>
                            <span className="text-purple-300">
                              {source.source.toUpperCase()}
                            </span>
                          </div>

                          {/* Table View */}
                          {source.data && source.data.length > 0 && (
                            <div className="overflow-x-auto rounded-xl border border-white/20">
                              <table className="w-full text-sm">
                                <thead className="bg-white/10">
                                  <tr>
                                    {getTableHeaders(source.data).map((header) => (
                                      <th
                                        key={header}
                                        className="px-4 py-3 text-left text-purple-300 font-semibold border-b border-white/20"
                                      >
                                        {header}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody>
                                  {source.data.map((record, recordIdx) => (
                                    <tr
                                      key={recordIdx}
                                      className="hover:bg-white/5 transition-colors border-b border-white/10 last:border-b-0"
                                    >
                                      {getTableHeaders(source.data).map((header) => (
                                        <td
                                          key={header}
                                          className="px-4 py-3 text-purple-100 max-w-xs truncate"
                                          title={formatCellValue(record[header])}
                                        >
                                          {formatCellValue(record[header])}
                                        </td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {/* Insights Section */}
              {summary?.insights && summary.insights.length > 0 && (
                <div className="mt-8 pt-8 border-t border-white/20">
                  <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-yellow-400" />
                    Key Insights
                  </h3>
                  <ul className="space-y-2">
                    {summary.insights.map((insight, idx) => (
                      <li key={idx} className="flex items-start gap-3 text-purple-200">
                        <span className="text-purple-400 mt-1">•</span>
                        <span>{insight}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Recommendations Section */}
              {summary?.recommendations && summary.recommendations.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                    <Zap className="w-5 h-5 text-blue-400" />
                    Recommendations
                  </h3>
                  <ul className="space-y-2">
                    {summary.recommendations.map((rec, idx) => (
                      <li key={idx} className="flex items-start gap-3 text-blue-200">
                        <span className="text-blue-400 mt-1">→</span>
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}