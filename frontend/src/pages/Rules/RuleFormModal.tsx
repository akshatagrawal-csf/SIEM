import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

const ruleSchema = z.object({
  name: z.string().min(1, "Name is required").max(255, "Name is too long"),
  description: z.string().optional(),
  enabled: z.boolean(),
  severity: z.enum(["Critical", "High", "Medium", "Low", "Informational"]),
  priority: z.enum(["P1", "P2", "P3", "P4", "P5"]),
  category: z.string().min(1, "Category is required"),
  conditionsJson: z.string().min(1, "Rule logic is required"),
});

type RuleFormValues = z.infer<typeof ruleSchema>;

import type { DetectionRule } from "@/api/rules";

interface RuleFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialData?: DetectionRule | null;
  onSubmit: (data: Partial<DetectionRule>) => Promise<void>;
}

export function RuleFormModal({ open, onOpenChange, initialData, onSubmit }: RuleFormModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [jsonError, setJsonError] = useState<string | null>(null);

  const form = useForm<RuleFormValues>({
    resolver: zodResolver(ruleSchema),
    defaultValues: {
      name: "",
      description: "",
      enabled: true,
      severity: "Medium",
      priority: "P3",
      category: "",
      conditionsJson: '{\n  "type": "AND",\n  "parameters": []\n}',
    },
  });

  useEffect(() => {
    if (open) {
      setJsonError(null);
      if (initialData) {
        form.reset({
          name: String(initialData.name || ""),
          description: String(initialData.description || ""),
          enabled: Boolean(initialData.enabled),
          severity: initialData.severity as "Critical" | "High" | "Medium" | "Low" | "Informational",
          priority: initialData.priority as "P1" | "P2" | "P3" | "P4" | "P5",
          category: String(initialData.category || ""),
          conditionsJson: initialData.conditions ? JSON.stringify(initialData.conditions, null, 2) : '{\n  "type": "AND",\n  "parameters": []\n}',
        });
      } else {
        form.reset({
          name: "",
          description: "",
          enabled: true,
          severity: "Medium",
          priority: "P3",
          category: "",
          conditionsJson: '{\n  "type": "AND",\n  "parameters": []\n}',
        });
      }
    }
  }, [open, initialData, form]);

  const handleSubmit = async (values: RuleFormValues) => {
    setJsonError(null);
    let parsedConditions;
    try {
      parsedConditions = JSON.parse(values.conditionsJson);
    } catch (e: unknown) {
      setJsonError(`Invalid JSON: ${(e as Error).message}`);
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        name: values.name,
        description: values.description,
        enabled: values.enabled,
        severity: values.severity,
        priority: values.priority,
        category: values.category,
        conditions: parsedConditions,
      });
      onOpenChange(false);
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } } };
      setJsonError(err.response?.data?.detail || "An error occurred while saving the rule.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !isSubmitting && onOpenChange(val)}>
      <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto border-border/50 bg-card/95 backdrop-blur-xl shadow-2xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl tracking-tight">
            {initialData ? "Edit Detection Rule" : "Create Detection Rule"}
          </DialogTitle>
          <DialogDescription>
            {initialData ? "Modify the rule logic and metadata." : "Define a new detection rule."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6 mt-4">
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Rule Name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. Brute Force Attempt" className="bg-background/50 border-border/50" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. Authentication" className="bg-background/50 border-border/50" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control as any}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Input placeholder="A brief description of this rule's objective..." className="bg-background/50 border-border/50" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <FormField
                control={form.control}
                name="severity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Severity</FormLabel>
                    <select 
                      className="flex h-10 w-full rounded-md border border-border/50 bg-background/50 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      {...field}
                    >
                      <option value="Critical">Critical</option>
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                      <option value="Informational">Informational</option>
                    </select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="priority"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Priority</FormLabel>
                    <select 
                      className="flex h-10 w-full rounded-md border border-border/50 bg-background/50 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      {...field}
                    >
                      <option value="P1">P1 (Highest)</option>
                      <option value="P2">P2</option>
                      <option value="P3">P3</option>
                      <option value="P4">P4</option>
                      <option value="P5">P5 (Lowest)</option>
                    </select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="enabled"
                render={({ field }) => (
                  <FormItem className="flex flex-col justify-center h-full pt-4">
                    <div className="flex items-center gap-2">
                      <FormControl>
                        <input
                          type="checkbox"
                          checked={field.value}
                          onChange={field.onChange}
                          className="h-4 w-4 rounded border-border/50 bg-background focus:ring-primary/50"
                        />
                      </FormControl>
                      <FormLabel className="!mt-0">Enabled</FormLabel>
                    </div>
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control as any}
              name="conditionsJson"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Rule Logic (JSON)</FormLabel>
                  <FormControl>
                    <textarea 
                      className="flex min-h-[200px] w-full rounded-md border border-border/50 bg-background/50 px-3 py-2 text-sm font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                  {jsonError && (
                    <p className="text-sm font-medium text-destructive mt-1">{jsonError}</p>
                  )}
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2 pt-4 border-t border-border/50">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Saving..." : initialData ? "Update Rule" : "Create Rule"}
              </Button>
            </div>

          </form>
        </Form>

      </DialogContent>
    </Dialog>
  );
}
