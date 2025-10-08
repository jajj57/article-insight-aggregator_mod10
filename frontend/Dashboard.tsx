"use client";

import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import Layout from "@/components/Layout";
import { Search, ExternalLink } from "lucide-react";

/* -----------------------------
   CSV parser + types
-------------------------------- */
export type DataRow = {
  Session_ID?: string;
  Summary?: string;
  Insights?: string;
  URL?: string;
  [key: string]: string | undefined;
};

function splitRows(csv: string): string[] {
  const rows: string[] = [];
  let i = 0, cur = "", inQuotes = false;
  while (i < csv.length) {
    const ch = csv[i];
    if (ch === '"') {
      if (inQuotes && csv[i + 1] === '"') {
        cur += '"'; i += 2; continue;
      }
      inQuotes = !inQuotes; i++; continue;
    }
    if ((ch === "\n" || ch === "\r") && !inQuotes) {
      if (cur.endsWith("\r")) cur = cur.slice(0, -1);
      rows.push(cur); cur = "";
      if (ch === "\r" && csv[i + 1] === "\n") i++;
      i++; continue;
    }
    cur += ch; i++;
  }
  if (cur) rows.push(cur);
  return rows;
}

function splitFields(row: string): string[] {
  const fields: string[] = [];
  let cur = "", inQuotes = false, i = 0;
  while (i < row.length) {
    const ch = row[i];
    if (ch === '"') {
      if (inQuotes && row[i + 1] === '"') {
        cur += '"'; i += 2; continue;
      }
      inQuotes = !inQuotes; i++; continue;
    }
    if (ch === "," && !inQuotes) {
      fields.push(cur); cur = ""; i++; continue;
    }
    cur += ch; i++;
  }
  fields.push(cur);
  return fields;
}

function cleanField(raw: string): string {
  let s = raw;
  if (s.charCodeAt(0) === 0xfeff) s = s.slice(1);
  s = s.trim();
  if (s.startsWith('"') && s.endsWith('"')) {
    s = s.slice(1, -1).replace(/""/g, '"');
  }
  return s;
}

function parseCSV(csvText: string): DataRow[] {
  if (!csvText) return [];
  const rows = splitRows(csvText);
  if (rows.length === 0) return [];
  const headerFields = splitFields(rows[0]).map(cleanField);

  const data: DataRow[] = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || /^\s*$/.test(row)) continue;
    const fields = splitFields(row).map(cleanField);
    const obj: Record<string, string> = {};
    for (let c = 0; c < headerFields.length; c++) {
      const key = headerFields[c] || `Col_${c}`;
      obj[key] = fields[c] ?? "";
    }
    data.push(obj as DataRow);
  }
  return data;
}

/* -----------------------------
   Dashboard Component
-------------------------------- */
const Dashboard = () => {
  const [data, setData] = useState<DataRow[]>([]);
  const [filteredData, setFilteredData] = useState<DataRow[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  // CSV endpoint (via AllOrigins for CORS)
  const SHEET_URL =
    process.env.NEXT_PUBLIC_SHEET_CSV_URL ??
    "https://api.allorigins.win/get?url=" +
      encodeURIComponent(
        "https://docs.google.com/spreadsheets/d/1TGJpl5PnPJlvNmhN79Q995ALCNaQ8ZFmyWNTOUqUKyw/export?format=csv&gid=0"
      );

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await fetch(SHEET_URL);
        if (!response.ok) throw new Error("Failed to fetch data");
        const responseData = await response.json();
        const csvText = responseData.contents;
        const parsedData = parseCSV(csvText);
        parsedData.reverse(); // newest first
        setData(parsedData);
        setFilteredData(parsedData);
        toast({
          title: "Success",
          description: `Loaded ${parsedData.length} records`,
        });
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to load data from Google Sheets",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, [toast]);

  useEffect(() => {
    const term = searchTerm.toLowerCase();
    if (!term) {
      setFilteredData(data);
      return;
    }
    const filtered = data.filter(
      (row) =>
        row.Summary?.toLowerCase().includes(term) ||
        row.URL?.toLowerCase().includes(term) ||
        row.Session_ID?.toLowerCase().includes(term)
    );
    setFilteredData(filtered);
  }, [searchTerm, data]);

  const formatInsights = (insights: string) => {
    if (!insights) return null;
    try {
      const parsed = JSON.parse(insights);
      if (Array.isArray(parsed)) {
        return parsed.map((line: string, index: number) => (
          <div key={index} className="mb-1">
            {line.trim()}
          </div>
        ));
      }
    } catch {/* not JSON */}
    return insights
      .split(/\r?\n/)
      .map((line, index) => (
        <div key={index} className="mb-1">
          {line.trim()}
        </div>
      ));
  };

  return (
    <Layout>
      <div className="animate-fade-in">
        <Card className="shadow-elevated">
          <CardHeader>
            <CardTitle className="text-2xl">Analytics Dashboard</CardTitle>
            <CardDescription>
              View and search through your article analysis results
            </CardDescription>
            
            <div className="relative max-w-sm mt-4">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                placeholder="Search by URL, Summary, or Session ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8 text-muted-foreground">
                Loading data...
              </div>
            ) : (
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-32">Session ID</TableHead>
                      <TableHead className="min-w-48">Summary</TableHead>
                      <TableHead className="min-w-64">Insights</TableHead>
                      <TableHead className="w-48">URL</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredData.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={4}
                          className="text-center py-8 text-muted-foreground"
                        >
                          {searchTerm ? "No results found" : "No data available"}
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredData.map((row, index) => (
                        <TableRow
                          key={`${row.Session_ID}-${index}`}
                          className="hover:bg-muted/50"
                        >
                          <TableCell className="font-mono text-sm">
                            {row.Session_ID}
                          </TableCell>
                          <TableCell className="max-w-sm">
                            <div className="whitespace-pre-wrap break-words">
                              {row.Summary}
                            </div>
                          </TableCell>
                          <TableCell className="max-w-md">
                            <div className="text-sm whitespace-pre-wrap break-words">
                              {formatInsights(row.Insights || "")}
                            </div>
                          </TableCell>
                          <TableCell className="max-w-xs">
                            {row.URL ? (
                              <a
                                href={row.URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-primary hover:underline break-all"
                              >
                                <span className="truncate max-w-32">
                                  {row.URL}
                                </span>
                                <ExternalLink className="h-3 w-3 flex-shrink-0" />
                              </a>
                            ) : (
                              <span className="text-muted-foreground">
                                No URL
                              </span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            )}
            {!isLoading && filteredData.length > 0 && (
              <div className="mt-4 text-sm text-muted-foreground">
                Showing {filteredData.length} of {data.length} records
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

export default Dashboard;