import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import PageMeta from "@/components/seo/PageMeta";
import { getSignupDestination } from "@/modules/billing/lib/plans";

const UFS = ["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"];

const Cadastro = () => {
  const [crm, setCrm] = useState("");
  const [crmUf, setCrmUf] = useState("");
  const [aceite, setAceite] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedPlan = searchParams.get("plan");
  const destination = getSignupDestination(requestedPlan);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) navigate(destination, { replace: true });
    });
  }, [destination, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error("A senha precisa ter pelo menos 8 caracteres.");
      return;
    }
    if (!/^\d{3,8}$/.test(crm.trim()) || !UFS.includes(crmUf)) {
      toast.error("Informe o número do CRM (só dígitos) e a UF.");
      return;
    }
    if (!aceite) {
      toast.error("Aceite os Termos de Uso e a Política de Privacidade para continuar.");
      return;
    }
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}${destination}`,
        data: { full_name: name, crm: crm.trim(), crm_uf: crmUf, terms_accepted_at: new Date().toISOString(), terms_version: "2026-11" },
      },
    });
    setLoading(false);
    if (error) {
      toast.error(error.message.includes("already registered")
        ? "Este e-mail já está cadastrado."
        : error.message);
      return;
    }
    if (!data.session) {
      toast.success("Conta criada. Enviamos um link de confirmação para o seu e-mail; abra-o para continuar.");
      return;
    }
    toast.success("Conta criada com sucesso!");
    navigate(destination, { replace: true });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-hero-gradient-subtle px-4">
      <PageMeta
        title="Criar conta grátis no PrescriMed"
        description="Cadastre-se gratuitamente no PrescriMed e prescreva com rapidez e segurança em pronto atendimento, urgência e emergência."
        path="/cadastro"
      />
      <div className="w-full max-w-md rounded-lg border border-border bg-card p-8 shadow-paper">
        <Link to="/" className="flex items-center justify-center gap-2 mb-8">
          <span className="flex size-10 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground">PM</span>
          <span className="text-xl font-extrabold text-foreground">PrescriMed</span>
        </Link>

        <h1 className="text-2xl font-bold text-foreground text-center">Criar conta grátis</h1>
        <p className="text-sm text-muted-foreground text-center mt-1">
          Comece gratuitamente, sem cartão de crédito
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nome completo</Label>
            <Input id="name" type="text" placeholder="Dr. João Silva" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2 space-y-2">
              <Label htmlFor="crm">CRM (número)</Label>
              <Input id="crm" inputMode="numeric" placeholder="12345" value={crm} onChange={(e) => setCrm(e.target.value.replace(/\D/g, ""))} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="crmuf">UF</Label>
              <select id="crmuf" value={crmUf} onChange={(e) => setCrmUf(e.target.value)} required className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm">
                <option value="">—</option>
                {UFS.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">E-mail</Label>
            <Input id="email" type="email" placeholder="seu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Senha</Label>
            <Input id="password" type="password" placeholder="Mínimo 8 caracteres" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" minLength={8} />
          </div>
          <label className="flex items-start gap-2 text-sm text-muted-foreground">
            <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} className="mt-1" />
            <span>Li e aceito os <Link to="/termos" target="_blank" className="text-primary hover:underline">Termos de Uso</Link> e a <Link to="/privacidade" target="_blank" className="text-primary hover:underline">Política de Privacidade</Link>. Sou médico(a) habilitado(a) e responsável pelas minhas prescrições.</span>
          </label>
          <Button variant="hero" className="w-full" type="submit" disabled={loading}>
            {loading ? "Criando…" : "Criar conta"}
          </Button>
        </form>

        <p className="mt-6 text-sm text-center text-muted-foreground">
          Já tem conta?{" "}
          <Link to="/login" className="text-primary font-medium hover:underline">
            Fazer login
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Cadastro;
