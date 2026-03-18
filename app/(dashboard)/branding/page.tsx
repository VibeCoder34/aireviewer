"use client";

import {
  Building2,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Linkedin,
  Loader2,
  Palette,
  Save,
  Trash2,
  Twitter,
  Upload,
} from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type BrandingData = {
  companyName: string;
  tagline: string;
  description: string;
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  website: string;
  linkedin: string;
  twitter: string;
};

const defaultBrandingData: BrandingData = {
  companyName: "",
  tagline: "",
  description: "",
  logoUrl: null,
  primaryColor: "#5b72ff",
  secondaryColor: "#1e293b",
  website: "",
  linkedin: "",
  twitter: "",
};

export default function BrandingPage() {
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);
  const [isUploading, setIsUploading] = React.useState(false);
  const [hasChanges, setHasChanges] = React.useState(false);
  const [branding, setBranding] = React.useState<BrandingData>(defaultBrandingData);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const fetchBranding = React.useCallback(async () => {
    setIsLoading(true);

    try {
      const response = await fetch("/api/branding");

      if (!response.ok) {
        throw new Error("Failed to fetch branding");
      }

      const data = (await response.json()) as { branding: BrandingData };
      setBranding(data.branding);
    } catch (error) {
      toast.error("Failed to load branding settings");
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchBranding();
  }, [fetchBranding]);

  const handleChange = <K extends keyof BrandingData>(field: K, value: BrandingData[K]) => {
    setBranding((prev) => ({ ...prev, [field]: value }));
    setHasChanges(true);
  };

  const handleSave = async () => {
    setIsSaving(true);

    try {
      const response = await fetch("/api/branding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(branding),
      });

      if (!response.ok) {
        throw new Error("Failed to save branding");
      }

      setHasChanges(false);
      toast.success("Branding settings saved successfully");
    } catch (error) {
      toast.error("Failed to save branding settings");
      console.error(error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const maxSize = 5 * 1024 * 1024; // 5MB
    if (file.size > maxSize) {
      toast.error("File too large. Please select an image under 5MB.");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }

    const allowedTypes = ["image/png", "image/jpeg", "image/jpg", "image/svg+xml", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      toast.error("Invalid file type. Please use PNG, JPG, SVG, or WebP.");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }

    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append("logo", file);

      const response = await fetch("/api/branding/logo", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const error = (await response.json()) as { error?: string };
        throw new Error(error.error ?? "Failed to upload logo");
      }

      const data = (await response.json()) as { logoUrl: string };
      setBranding((prev) => ({ ...prev, logoUrl: data.logoUrl }));
      toast.success("Logo uploaded successfully");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to upload logo");
      console.error(error);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleLogoDelete = async () => {
    setIsUploading(true);

    try {
      const response = await fetch("/api/branding/logo", {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete logo");
      }

      setBranding((prev) => ({ ...prev, logoUrl: null }));
      toast.success("Logo removed successfully");
    } catch (error) {
      toast.error("Failed to remove logo");
      console.error(error);
    } finally {
      setIsUploading(false);
    }
  };

  if (isLoading) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </main>
    );
  }

  return (
    <main className="w-full bg-background px-4 py-6 md:px-8 lg:px-10">
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
              <Palette className="h-5 w-5 text-primary" />
              Company Branding
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Customize how your company appears to candidates during interviews.
            </p>
          </div>
          {hasChanges && (
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Changes
            </Button>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Card className="transition-colors hover:border-primary/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Building2 className="h-4 w-4 text-primary" />
                  Company Information
                </CardTitle>
                <CardDescription>
                  Basic details about your organization shown to candidates.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <label htmlFor="company-name" className="text-sm font-medium">
                    Company Name
                  </label>
                  <Input
                    id="company-name"
                    value={branding.companyName}
                    onChange={(e) => handleChange("companyName", e.target.value)}
                    placeholder="Enter company name"
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="tagline" className="text-sm font-medium">
                    Tagline
                  </label>
                  <Input
                    id="tagline"
                    value={branding.tagline}
                    onChange={(e) => handleChange("tagline", e.target.value)}
                    placeholder="A short slogan or motto"
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="description" className="text-sm font-medium">
                    Company Description
                  </label>
                  <Textarea
                    id="description"
                    value={branding.description}
                    onChange={(e) => handleChange("description", e.target.value)}
                    placeholder="Brief description of your company"
                    className="min-h-28"
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="transition-colors hover:border-primary/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Globe className="h-4 w-4 text-primary" />
                  Online Presence
                </CardTitle>
                <CardDescription>Links to your company's online profiles.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <label htmlFor="website" className="flex items-center gap-2 text-sm font-medium">
                    <ExternalLink className="h-3.5 w-3.5" />
                    Website
                  </label>
                  <Input
                    id="website"
                    type="url"
                    value={branding.website}
                    onChange={(e) => handleChange("website", e.target.value)}
                    placeholder="https://yourcompany.com"
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="linkedin" className="flex items-center gap-2 text-sm font-medium">
                    <Linkedin className="h-3.5 w-3.5" />
                    LinkedIn
                  </label>
                  <Input
                    id="linkedin"
                    type="url"
                    value={branding.linkedin}
                    onChange={(e) => handleChange("linkedin", e.target.value)}
                    placeholder="https://linkedin.com/company/yourcompany"
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="twitter" className="flex items-center gap-2 text-sm font-medium">
                    <Twitter className="h-3.5 w-3.5" />
                    Twitter / X
                  </label>
                  <Input
                    id="twitter"
                    type="url"
                    value={branding.twitter}
                    onChange={(e) => handleChange("twitter", e.target.value)}
                    placeholder="https://twitter.com/yourcompany"
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="transition-colors hover:border-primary/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ImageIcon className="h-4 w-4 text-primary" />
                  Company Logo
                </CardTitle>
                <CardDescription>Upload your company logo for interview pages.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col items-center gap-4">
                  <div className="flex h-32 w-32 items-center justify-center rounded-xl border-2 border-dashed border-border bg-muted/30">
                    {branding.logoUrl ? (
                      <img
                        src={branding.logoUrl}
                        alt="Company logo"
                        className="h-full w-full rounded-xl object-contain p-2"
                      />
                    ) : (
                      <div className="text-center">
                        <ImageIcon className="mx-auto h-8 w-8 text-muted-foreground" />
                        <p className="mt-1 text-xs text-muted-foreground">No logo</p>
                      </div>
                    )}
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/svg+xml,image/webp"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                  <div className="flex w-full gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      disabled={isUploading}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {isUploading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Upload className="h-4 w-4" />
                      )}
                      {isUploading ? "Uploading..." : "Upload Logo"}
                    </Button>
                    {branding.logoUrl && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isUploading}
                        onClick={handleLogoDelete}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  <p className="text-center text-xs text-muted-foreground">
                    Recommended: 512x512px, PNG or SVG. Max 5MB.
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="transition-colors hover:border-primary/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Palette className="h-4 w-4 text-primary" />
                  Brand Colors
                </CardTitle>
                <CardDescription>Colors used throughout the interview experience.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <label htmlFor="primary-color" className="text-sm font-medium">
                    Primary Color
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      id="primary-color"
                      type="color"
                      value={branding.primaryColor}
                      onChange={(e) => handleChange("primaryColor", e.target.value)}
                      className="h-10 w-14 cursor-pointer rounded-md border border-border bg-background p-1"
                    />
                    <Input
                      value={branding.primaryColor}
                      onChange={(e) => handleChange("primaryColor", e.target.value)}
                      className="flex-1 font-mono text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="secondary-color" className="text-sm font-medium">
                    Secondary Color
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      id="secondary-color"
                      type="color"
                      value={branding.secondaryColor}
                      onChange={(e) => handleChange("secondaryColor", e.target.value)}
                      className="h-10 w-14 cursor-pointer rounded-md border border-border bg-background p-1"
                    />
                    <Input
                      value={branding.secondaryColor}
                      onChange={(e) => handleChange("secondaryColor", e.target.value)}
                      className="flex-1 font-mono text-sm"
                    />
                  </div>
                </div>

                <div className="mt-4 rounded-lg border border-border p-4">
                  <p className="mb-2 text-xs font-medium text-muted-foreground">Preview</p>
                  <div className="flex items-center gap-2">
                    <div
                      className="h-8 w-8 rounded-md"
                      style={{ backgroundColor: branding.primaryColor }}
                    />
                    <div
                      className="h-8 w-8 rounded-md"
                      style={{ backgroundColor: branding.secondaryColor }}
                    />
                    <div className="ml-2 flex-1">
                      <p className="text-sm font-medium" style={{ color: branding.primaryColor }}>
                        {branding.companyName || "Company Name"}
                      </p>
                      <p className="text-xs" style={{ color: branding.secondaryColor }}>
                        {branding.tagline || "Your tagline here"}
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {hasChanges && (
          <div className="flex justify-end">
            <Button onClick={handleSave} disabled={isSaving} size="lg">
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Branding Settings
            </Button>
          </div>
        )}
      </div>
    </main>
  );
}
