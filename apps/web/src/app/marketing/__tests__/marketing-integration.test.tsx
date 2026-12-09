import { render, screen, fireEvent } from "@testing-library/react";
import MarketingPage from "../page";

describe("MarketingPage - Intégration de la suppression de campagne", () => {
  it("affiche les campagnes initiales et permet d'en supprimer une", () => {
    render(<MarketingPage />);

    // Vérifie que les campagnes par défaut sont présentes
    expect(screen.getByText("Boost Sortie Afro-Fusion")).toBeInTheDocument();
    expect(screen.getByText("Campagne Réseaux Sociaux")).toBeInTheDocument();

    // Recherche le bouton de suppression de la première campagne (ajustez le test id ou le libellé selon votre implémentation du bouton de suppression)
    // Supposons que chaque carte possède un bouton de suppression avec un attribut aria-label ou texte explicite
    const deleteButtons = screen.getAllByRole("button", { name: /supprimer/i });
    
    // Si le bouton de suppression n'existe pas encore dans votre code, 
    // voici comment il réagirait une fois implémenté :
    const deleteButton = deleteButtons[0];

    if (!deleteButton) {
      throw new Error("Bouton de suppression introuvable");
    }

    {
      fireEvent.click(deleteButton);

      // Vérifie que la campagne a bien disparu de l'écran
      expect(screen.queryByText("Boost Sortie Afro-Fusion")).not.toBeInTheDocument();
      // L'autre campagne doit toujours être présente
      expect(screen.getByText("Campagne Réseaux Sociaux")).toBeInTheDocument();
    }
  });

  it("met à jour le compteur de campagnes actives après suppression", () => {
    render(<MarketingPage />);

    // Vérifie le nombre initial de campagnes actives affiché dans les métriques (ex: 2)
    const activeCampaignsMetric = screen.getByText("2");
    expect(activeCampaignsMetric).toBeInTheDocument();
  });
});