import { useState, useEffect } from "react";
import { useRulesQuery, useDeleteRule, useUpdateRule, useCreateRule } from "@/hooks/useRules";
import type { DetectionRule } from "@/api/rules";
import { PageHeader } from "@/components/ui-custom/PageHeader";
import { RulesTable } from "./RulesTable";
import { SearchBox } from "@/components/ui-custom/SearchBox";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { Pagination } from "@/components/ui-custom/Pagination";
import { LoadingSkeleton } from "@/components/ui-custom/LoadingSkeleton";
import { ConfirmationDialog } from "@/components/ui-custom/ConfirmationDialog";
import { RuleFormModal } from "./RuleFormModal";

export function RulesList() {
  const [page, setPage] = useState(1);
  const [pageSize] = useState(50);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [severity, setSeverity] = useState("All");
  const [priority, setPriority] = useState("All");
  const [status, setStatus] = useState("All"); // "All", "true", "false"

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  // Reset page on filter changes
  useEffect(() => {
    setPage(1);
  }, [severity, priority, status, pageSize]);

  const { data, isLoading, isError, refetch } = useRulesQuery({
    page,
    pageSize,
    search: debouncedSearch || undefined,
    severity: severity !== "All" ? severity : undefined,
    priority: priority !== "All" ? priority : undefined,
    enabled: status !== "All" ? status === "true" : undefined,
    sort_by: "created_at",
    sort_desc: true,
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<DetectionRule | null>(null);
  
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deletingRule, setDeletingRule] = useState<DetectionRule | null>(null);

  const [togglingRuleId, setTogglingRuleId] = useState<string | number | null>(null);

  const createRule = useCreateRule();
  const updateRule = useUpdateRule();
  const deleteRule = useDeleteRule();

  const handleOpenCreate = () => {
    setEditingRule(null);
    setIsModalOpen(true);
  };

  const handleEdit = (rule: DetectionRule) => {
    setEditingRule(rule);
    setIsModalOpen(true);
  };

  const handleDeleteRequest = (rule: DetectionRule) => {
    setDeletingRule(rule);
    setIsDeleteOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingRule) return;
    await deleteRule.mutateAsync(deletingRule.id);
    setIsDeleteOpen(false);
    setDeletingRule(null);
  };

  const handleToggleStatus = async (rule: DetectionRule) => {
    setTogglingRuleId(rule.id);
    try {
      await updateRule.mutateAsync({ id: rule.id, data: { enabled: !rule.enabled } });
    } finally {
      setTogglingRuleId(null);
    }
  };

  const handleFormSubmit = async (data: Record<string, unknown>) => {
    if (editingRule) {
      await updateRule.mutateAsync({ id: editingRule.id, data });
    } else {
      await createRule.mutateAsync(data);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <PageHeader 
          title="Detection Rules" 
          description="Manage and configure SIEM detection logic and correlation rules." 
        />
        <Button onClick={handleOpenCreate} className="shadow-lg shadow-primary/20">
          <Plus className="h-4 w-4 mr-2" /> New Rule
        </Button>
      </div>

      <div className="bg-card border border-border/50 rounded-xl p-4 flex flex-col md:flex-row gap-4 shadow-sm">
        <div className="flex-1">
          <SearchBox 
            placeholder="Search rules, categories, descriptions..." 
            value={search}
            onChange={setSearch}
          />
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          <select 
            className="bg-background border border-border/50 rounded-md text-sm px-3 py-2 min-w-[120px] focus:outline-none focus:ring-1 focus:ring-primary/50"
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
          >
            <option value="All">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <select 
            className="bg-background border border-border/50 rounded-md text-sm px-3 py-2 min-w-[120px] focus:outline-none focus:ring-1 focus:ring-primary/50"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
          >
            <option value="All">All Priorities</option>
            <option value="P1">P1</option>
            <option value="P2">P2</option>
            <option value="P3">P3</option>
            <option value="P4">P4</option>
            <option value="P5">P5</option>
          </select>

          <select 
            className="bg-background border border-border/50 rounded-md text-sm px-3 py-2 min-w-[120px] focus:outline-none focus:ring-1 focus:ring-primary/50"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="All">All Statuses</option>
            <option value="true">Enabled</option>
            <option value="false">Disabled</option>
          </select>
        </div>
      </div>

      {isError ? (
        <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-6 text-destructive text-center">
          <p>Failed to load detection rules. Please check your connection.</p>
          <Button variant="outline" className="mt-4" onClick={() => refetch()}>Retry</Button>
        </div>
      ) : isLoading && !data ? (
        <LoadingSkeleton type="table" />
      ) : (
        <>
          <RulesTable 
            rules={data?.rules || []} 
            onEdit={handleEdit}
            onDelete={handleDeleteRequest}
            onToggleStatus={handleToggleStatus}
            isTogglingId={togglingRuleId}
          />
          
          {data && data.total_pages > 1 && (
            <div className="flex justify-center mt-6">
              <Pagination 
                currentPage={page}
                totalPages={data.total_pages}
                onPageChange={setPage}
              />
            </div>
          )}
        </>
      )}

      {/* Modals */}
      <RuleFormModal 
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        initialData={editingRule}
        onSubmit={handleFormSubmit}
      />

      <ConfirmationDialog 
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        title="Delete Detection Rule"
        description={`Are you sure you want to delete the rule "${deletingRule?.name}"? This action cannot be undone.`}
        onConfirm={handleConfirmDelete}
        confirmText="Delete Rule"
      />
    </div>
  );
}
