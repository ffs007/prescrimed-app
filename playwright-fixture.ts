// Shim local — o pacote "lovable-agent-playwright-config" do original só existia no
// sandbox do Lovable (stub 0.0.0 no npm). Mantém a mesma interface (test, expect)
// diretamente sobre @playwright/test.
export { test, expect } from "@playwright/test";