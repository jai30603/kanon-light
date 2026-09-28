import { Metadata } from "next";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata: Metadata = {
  title: "Set New Password - Kanon Light",
  description: "Set a new password for your Kanon Light account.",
};

export default function ResetPasswordPage() {
  return <ResetPasswordForm />;
}
