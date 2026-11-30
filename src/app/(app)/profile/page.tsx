"use client";

import { useEffect, useState } from "react";
import { UserRound } from "lucide-react";
import { resolveFileUrl } from "@/components/files/attachment-actions";
import { useAuth } from "@/components/providers/auth-provider";
import { authApi } from "@/lib/api";
import { toast, toastFromError } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/ui/page-header";
import { PageLoading } from "@/components/ui/page-loading";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { themeForRole } from "@/lib/theme";
import {
  fieldErrorsFromApi,
  firstFieldError,
  parseForm,
  type FieldErrors,
} from "@/lib/validation/form";
import {
  changeEmailSchema,
  changePasswordSchema,
  updateProfileSchema,
} from "@/lib/validation/schemas";

const fieldInput = "h-9 rounded-md border-border bg-white px-2.5 text-sm";

function toDateInput(value?: string | null) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [pending, setPending] = useState(false);
  const [emailPending, setEmailPending] = useState(false);
  const [passwordPending, setPasswordPending] = useState(false);
  const [verifyPending, setVerifyPending] = useState(false);
  const [passwordVerified, setPasswordVerified] = useState(false);
  const [gender, setGender] = useState("PREFER_NOT_TO_SAY");
  const [form, setForm] = useState({
    firstName: "",
    middleName: "",
    lastName: "",
    phoneNumber: "",
    dateOfBirth: "",
    department: "",
    qualification: "",
    bio: "",
    guardianName: "",
    guardianPhone: "",
    guardianEmail: "",
    emergencyContact: "",
  });
  const [emailForm, setEmailForm] = useState({
    email: "",
    currentPassword: "",
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [emailErrors, setEmailErrors] = useState<FieldErrors>({});
  const [passwordErrors, setPasswordErrors] = useState<FieldErrors>({});
  const [photoPending, setPhotoPending] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setGender(user.gender ?? "PREFER_NOT_TO_SAY");
    setForm({
      firstName: user.firstName,
      middleName: user.middleName ?? "",
      lastName: user.lastName,
      phoneNumber: user.phoneNumber,
      dateOfBirth: toDateInput(user.dateOfBirth),
      department: user.teacher?.department ?? "",
      qualification: user.teacher?.qualification ?? "",
      bio: user.teacher?.bio ?? "",
      guardianName: user.student?.guardianName ?? "",
      guardianPhone: user.student?.guardianPhone ?? "",
      guardianEmail: user.student?.guardianEmail ?? "",
      emergencyContact: user.student?.emergencyContact ?? "",
    });
    setEmailForm({
      email: user.email,
      currentPassword: "",
    });
    setPasswordForm({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });
    setPasswordVerified(false);
  }, [user]);

  if (!user) {
    return <PageLoading label="Loading profile…" />;
  }

  function update(key: keyof typeof form, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = parseForm(updateProfileSchema, {
      firstName: form.firstName,
      middleName: form.middleName || null,
      lastName: form.lastName,
      phoneNumber: form.phoneNumber,
      gender,
      dateOfBirth: form.dateOfBirth || null,
      ...(user!.role === "TEACHER" || user!.teacher
        ? {
            department: form.department || null,
            qualification: form.qualification || null,
            bio: form.bio || null,
          }
        : {}),
      ...(user!.role === "STUDENT" || user!.student
        ? {
            guardianName: form.guardianName,
            guardianPhone: form.guardianPhone,
            guardianEmail: form.guardianEmail || null,
            emergencyContact: form.emergencyContact || null,
          }
        : {}),
    });
    if (!parsed.ok) {
      setFieldErrors(parsed.fieldErrors);
      toast.error(firstFieldError(parsed.fieldErrors) ?? "Check the form");
      return;
    }
    setFieldErrors({});
    setPending(true);
    try {
      const payload: Record<string, unknown> = {
        firstName: parsed.data.firstName,
        middleName: parsed.data.middleName ?? null,
        lastName: parsed.data.lastName,
        phoneNumber: parsed.data.phoneNumber,
        gender: parsed.data.gender,
        dateOfBirth: parsed.data.dateOfBirth
          ? new Date(parsed.data.dateOfBirth).toISOString()
          : null,
      };

      if (user!.role === "TEACHER" || user!.teacher) {
        payload.department = parsed.data.department ?? null;
        payload.qualification = parsed.data.qualification ?? null;
        payload.bio = parsed.data.bio ?? null;
      }

      if (user!.role === "STUDENT" || user!.student) {
        payload.guardianName = parsed.data.guardianName;
        payload.guardianPhone = parsed.data.guardianPhone;
        payload.guardianEmail = parsed.data.guardianEmail ?? null;
        payload.emergencyContact = parsed.data.emergencyContact ?? null;
      }

      await authApi.updateProfile(payload);
      await refreshUser();
      toast.success("Profile saved");
    } catch (err) {
      setFieldErrors(fieldErrorsFromApi(err));
      toastFromError(err, "Could not save profile");
    } finally {
      setPending(false);
    }
  }

  async function onChangeEmail() {
    const parsed = parseForm(changeEmailSchema, emailForm);
    if (!parsed.ok) {
      setEmailErrors(parsed.fieldErrors);
      toast.error(firstFieldError(parsed.fieldErrors) ?? "Check the form");
      return;
    }
    const nextEmail = parsed.data.email.trim().toLowerCase();
    if (nextEmail === user!.email.trim().toLowerCase()) {
      toast.error("That is already your email address.");
      return;
    }
    setEmailErrors({});
    setEmailPending(true);
    try {
      await authApi.changeEmail({
        email: nextEmail,
        currentPassword: parsed.data.currentPassword,
      });
      setEmailForm((prev) => ({ ...prev, currentPassword: "" }));
      await refreshUser();
      toast.success("Email updated", "Use this address the next time you sign in.");
    } catch (err) {
      setEmailErrors(fieldErrorsFromApi(err));
      toastFromError(err, "Could not update email");
    } finally {
      setEmailPending(false);
    }
  }

  async function onChangePassword() {
    const parsed = parseForm(changePasswordSchema, passwordForm);
    if (!parsed.ok) {
      setPasswordErrors(parsed.fieldErrors);
      toast.error(firstFieldError(parsed.fieldErrors) ?? "Check the form");
      return;
    }
    setPasswordErrors({});
    setPasswordPending(true);
    try {
      await authApi.changePassword({
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
        confirmPassword: parsed.data.confirmPassword,
      });
      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      setPasswordVerified(false);
      toast.success("Password updated", "Use the new password the next time you sign in.");
    } catch (err) {
      setPasswordErrors(fieldErrorsFromApi(err));
      toastFromError(err, "Could not update password");
    } finally {
      setPasswordPending(false);
    }
  }

  async function onVerifyCurrentPassword() {
    if (!passwordForm.currentPassword) {
      toast.error("Enter your current password first.");
      return;
    }
    setVerifyPending(true);
    try {
      await authApi.verifyCurrentPassword(passwordForm.currentPassword);
      setPasswordVerified(true);
      toast.success("Current password verified");
    } catch (err) {
      setPasswordVerified(false);
      toastFromError(err, "Could not verify current password");
    } finally {
      setVerifyPending(false);
    }
  }

  const roleLabel = themeForRole(user.role).label;
  const photoSrc =
    photoPreview || resolveFileUrl(user.profileImage) || null;

  async function onPhotoChange(file: File | null) {
    setPhotoPreview((current) => {
      if (current) URL.revokeObjectURL(current);
      return file ? URL.createObjectURL(file) : null;
    });
    if (!file) return;
    setPhotoPending(true);
    try {
      await authApi.uploadProfileImage(file);
      await refreshUser();
      toast.success("Profile photo saved");
    } catch (err) {
      toastFromError(
        err,
        "The photo could not be uploaded. Use JPEG, PNG, or WebP under 5 MB.",
      );
      setPhotoPreview((current) => {
        if (current) URL.revokeObjectURL(current);
        return null;
      });
    } finally {
      setPhotoPending(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div className="flex flex-wrap items-start gap-4">
        <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-dark text-lg font-semibold tracking-wide text-white">
          {photoSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photoSrc} alt="" className="size-full object-cover" />
          ) : (
            <>
              {user.firstName[0]}
              {user.lastName[0]}
            </>
          )}
        </div>
        <PageHeader
          eyebrow="Account"
          title="Profile"
          description={`${roleLabel}${user.school?.name ? ` · ${user.school.name}` : ""}`}
          className="pb-0"
        />
      </div>

      <section className="space-y-3.5 border-b border-border pb-6">
        <div>
          <h2 className="text-sm font-semibold text-brand-dark">Profile photo</h2>
          <p className="mt-0.5 text-[12px] text-zinc-400">
            Use JPEG, PNG, or WebP under 5 MB. Phone HEIC photos will not upload.
            This photo shows on your account menu.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-zinc-50">
            {photoSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoSrc} alt="" className="size-full object-cover" />
            ) : (
              <UserRound className="size-6 text-zinc-400" />
            )}
          </div>
          <Input
            id="profilePhoto"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={photoPending}
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              void onPhotoChange(file);
              e.target.value = "";
            }}
            className="h-9 max-w-xs rounded-md bg-transparent"
          />
          {photoPending ? (
            <span className="text-[12px] text-muted-foreground">Saving…</span>
          ) : null}
        </div>
      </section>

      <form onSubmit={onSubmit} className="relative space-y-8">
        {pending && <PageLoading overlay label="Saving profile…" />}
        <FieldError message={firstFieldError(fieldErrors)} />

        <section className="space-y-3.5 border-b border-border pb-6">
          <div>
            <h2 className="text-sm font-semibold text-brand-dark">
              Personal details
            </h2>
            <p className="mt-0.5 text-[12px] text-zinc-400">
              Name, phone, and other profile information.
            </p>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field
              label="First name"
              id="firstName"
              value={form.firstName}
              onChange={update}
              required
            />
            <Field
              label="Last name"
              id="lastName"
              value={form.lastName}
              onChange={update}
              required
            />
            <Field
              label="Middle name"
              id="middleName"
              value={form.middleName}
              onChange={update}
            />
            <div className="space-y-1.5">
              <Label className="text-[13px] text-zinc-600">Gender</Label>
              <Select value={gender} onValueChange={(v) => setGender(v ?? gender)}>
                <SelectTrigger className={`w-full ${fieldInput}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MALE">Male</SelectItem>
                  <SelectItem value="FEMALE">Female</SelectItem>
                  <SelectItem value="OTHER">Other</SelectItem>
                  <SelectItem value="PREFER_NOT_TO_SAY">
                    Prefer not to say
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Field
              label="Phone"
              id="phoneNumber"
              value={form.phoneNumber}
              onChange={update}
              required
            />
            <Field
              label="Date of birth"
              id="dateOfBirth"
              type="date"
              value={form.dateOfBirth}
              onChange={update}
            />
          </div>
        </section>

        {user.teacher && (
          <section className="space-y-3.5 border-b border-border pb-6">
            <div>
              <h2 className="text-sm font-semibold text-brand-dark">
                Teaching profile
              </h2>
              <p className="mt-0.5 text-[12px] text-zinc-400">
                Employee no. {user.teacher.employeeNumber}
              </p>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field
                label="Department"
                id="department"
                value={form.department}
                onChange={update}
                placeholder="Mathematics"
              />
              <Field
                label="Qualification"
                id="qualification"
                value={form.qualification}
                onChange={update}
                placeholder="B.Ed, MSc…"
              />
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="bio" className="text-[13px] text-zinc-600">
                  Bio
                </Label>
                <Textarea
                  id="bio"
                  value={form.bio}
                  onChange={(e) => update("bio", e.target.value)}
                  className="min-h-[80px] rounded-md border-border bg-white text-sm"
                  rows={3}
                />
              </div>
            </div>
          </section>
        )}

        {user.student && (
          <section className="space-y-3.5 border-b border-border pb-6">
            <div>
              <h2 className="text-sm font-semibold text-brand-dark">Guardian</h2>
              <p className="mt-0.5 text-[12px] text-zinc-400">
                Student no. {user.student.studentNumber}
              </p>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field
                label="Guardian name"
                id="guardianName"
                value={form.guardianName}
                onChange={update}
                required
              />
              <Field
                label="Guardian phone"
                id="guardianPhone"
                value={form.guardianPhone}
                onChange={update}
                required
              />
              <Field
                label="Guardian email"
                id="guardianEmail"
                type="email"
                value={form.guardianEmail}
                onChange={update}
              />
              <Field
                label="Emergency contact"
                id="emergencyContact"
                value={form.emergencyContact}
                onChange={update}
              />
            </div>
          </section>
        )}

        {user.school && (
          <section className="space-y-2 border-b border-border pb-6">
            <h2 className="text-sm font-semibold text-brand-dark">School</h2>
            <dl className="grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-[12px] text-zinc-400">Name</dt>
                <dd className="mt-0.5 text-sm font-medium text-brand-dark">
                  {user.school.name}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] text-zinc-400">Code</dt>
                <dd className="mt-0.5 font-mono text-sm text-brand-dark">
                  {user.school.code}
                </dd>
              </div>
            </dl>
          </section>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          <Button type="submit" disabled={pending} size="sm">
            {pending ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </form>

      <section className="space-y-4 border-t border-border pt-8">
        <div>
          <h2 className="text-sm font-semibold text-brand-dark">Sign in</h2>
          <p className="mt-0.5 text-[12px] text-zinc-400">
            Change the email and password you use to log in. Current password is required.
          </p>
        </div>

        <div className="space-y-3.5 rounded-xl border border-border bg-white p-4">
          <div>
            <h3 className="text-[13px] font-medium text-brand-dark">Email</h3>
            <p className="mt-0.5 text-[12px] text-zinc-400">
              Current: {user.email}
            </p>
          </div>
          <FieldError message={firstFieldError(emailErrors)} />
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="accountEmail" className="text-[13px] text-zinc-600">
                New email
              </Label>
              <Input
                id="accountEmail"
                type="email"
                value={emailForm.email}
                autoComplete="email"
                onChange={(e) =>
                  setEmailForm((p) => ({ ...p, email: e.target.value }))
                }
                className={fieldInput}
                aria-invalid={Boolean(emailErrors.email)}
              />
              <FieldError message={emailErrors.email} />
            </div>
            <div className="space-y-1.5">
              <Label
                htmlFor="emailCurrentPassword"
                className="text-[13px] text-zinc-600"
              >
                Current password
              </Label>
              <Input
                id="emailCurrentPassword"
                type="password"
                value={emailForm.currentPassword}
                autoComplete="current-password"
                onChange={(e) =>
                  setEmailForm((p) => ({ ...p, currentPassword: e.target.value }))
                }
                className={fieldInput}
                aria-invalid={Boolean(emailErrors.currentPassword)}
              />
              <FieldError message={emailErrors.currentPassword} />
            </div>
          </div>
          <div className="flex justify-end">
            <Button
              type="button"
              onClick={() => void onChangeEmail()}
              disabled={emailPending}
              size="sm"
            >
              {emailPending ? "Updating…" : "Change email"}
            </Button>
          </div>
        </div>

        <div className="space-y-3.5 rounded-xl border border-border bg-white p-4">
          <div>
            <h3 className="text-[13px] font-medium text-brand-dark">Password</h3>
            <p className="mt-0.5 text-[12px] text-zinc-400">
              Enter your current password first, then set a new one.
            </p>
          </div>
          <FieldError message={firstFieldError(passwordErrors)} />
          <div className="grid gap-3.5 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="currentPassword" className="text-[13px] text-zinc-600">
                Current password
              </Label>
              <Input
                id="currentPassword"
                type="password"
                value={passwordForm.currentPassword}
                autoComplete="current-password"
                onChange={(e) =>
                  setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))
                }
                className={fieldInput}
                aria-invalid={Boolean(passwordErrors.currentPassword)}
              />
              <FieldError message={passwordErrors.currentPassword} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[13px] text-zinc-600">Verify</Label>
              <Button
                type="button"
                variant="outline"
                onClick={() => void onVerifyCurrentPassword()}
                disabled={verifyPending || passwordPending}
                className="h-9 w-full justify-center"
              >
                {verifyPending ? "Verifying…" : "Verify current password"}
              </Button>
            </div>
          </div>

          {passwordVerified && (
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="newPassword" className="text-[13px] text-zinc-600">
                  New password
                </Label>
                <Input
                  id="newPassword"
                  type="password"
                  value={passwordForm.newPassword}
                  autoComplete="new-password"
                  onChange={(e) =>
                    setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))
                  }
                  className={fieldInput}
                  aria-invalid={Boolean(passwordErrors.newPassword)}
                />
                <FieldError message={passwordErrors.newPassword} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirmPassword" className="text-[13px] text-zinc-600">
                  Confirm new password
                </Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={passwordForm.confirmPassword}
                  autoComplete="new-password"
                  onChange={(e) =>
                    setPasswordForm((p) => ({ ...p, confirmPassword: e.target.value }))
                  }
                  className={fieldInput}
                  aria-invalid={Boolean(passwordErrors.confirmPassword)}
                />
                <FieldError message={passwordErrors.confirmPassword} />
              </div>
            </div>
          )}
          <div className="flex justify-end">
            <Button
              type="button"
              onClick={() => void onChangePassword()}
              disabled={passwordPending || !passwordVerified}
              size="sm"
            >
              {passwordPending ? "Updating…" : "Change password"}
            </Button>
          </div>
        </div>
      </section>

      <p className="flex items-center gap-2 text-[12px] text-zinc-400">
        <UserRound className="size-3.5" />
        Signed in as {user.email}
      </p>
    </div>
  );
}

function Field({
  label,
  id,
  value,
  onChange,
  type = "text",
  required,
  placeholder,
  hint,
  autoComplete,
}: {
  label: string;
  id: keyof {
    firstName: string;
    middleName: string;
    lastName: string;
    phoneNumber: string;
    dateOfBirth: string;
    department: string;
    qualification: string;
    bio: string;
    guardianName: string;
    guardianPhone: string;
    guardianEmail: string;
    emergencyContact: string;
  };
  value: string;
  onChange: (key: typeof id, value: string) => void;
  type?: string;
  required?: boolean;
  placeholder?: string;
  hint?: string;
  autoComplete?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-[13px] text-zinc-600">
        {label}
        {!required && type !== "password" && (
          <span className="ml-1 font-normal text-zinc-400">(optional)</span>
        )}
      </Label>
      <Input
        id={id}
        type={type}
        required={required}
        value={value}
        placeholder={placeholder}
        autoComplete={autoComplete}
        onChange={(e) => onChange(id, e.target.value)}
        className={fieldInput}
      />
      {hint && <p className="text-[11px] text-zinc-400">{hint}</p>}
    </div>
  );
}
