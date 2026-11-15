import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { User } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

/** Menu da conta sobre o protótipo: assinatura e sair. Fica no canto inferior esquerdo para não cobrir o atendimento. */
export default function AccountMenu() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const sair = async () => {
    try { await signOut(); } catch { toast.error("Não foi possível encerrar a sessão no servidor; dados locais foram apagados."); }
    navigate("/login", { replace: true });
  };
  return (
    <div className="fixed bottom-3 left-3 z-50">
      <DropdownMenu>
        <DropdownMenuTrigger aria-label="Conta" className="flex h-9 w-9 items-center justify-center rounded-full border bg-card text-foreground shadow-md hover:bg-accent">
          <User className="h-4 w-4" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" side="top">
          <DropdownMenuLabel className="max-w-[220px] truncate text-xs font-normal text-muted-foreground">{user?.email}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild><Link to="/app/assinatura">Assinatura</Link></DropdownMenuItem>
          <DropdownMenuItem onSelect={sair}>Sair</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
