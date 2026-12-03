import { render, screen, fireEvent } from "@testing-library/react";
import MarketingPage from "../page";

describe("MarketingPage Component & Campaign Form", () => {
  it("affiche correctement les métriques et le bouton de création", () => {
    render(<MarketingPage />);

    // Vérifie le titre principal
    expect(screen.getByRole("heading", { name: /Espace Marketing/i })).toBeInTheDocument();

    // Vérifie la présence des cartes de métriques clés
    expect(screen.getByText("Portée Totale")).toBeInTheDocument();
    expect(screen.getByText("Campagnes Actives")).toBeInTheDocument();

    // Vérifie que le bouton pour ouvrir le formulaire est présent
    expect(screen.getByRole("button", { name: /Nouvelle Campagne/i })).toBeInTheDocument();
  });

  it("ouvre et ferme la modale du formulaire de campagne", () => {
    render(<MarketingPage />);

    // La modale ne doit pas être visible initialement
    expect(screen.queryByText(/Créer une nouvelle campagne/i)).not.toBeInTheDocument();

    // Clique sur "Nouvelle Campagne" pour ouvrir la modale
    const openButton = screen.getByRole("button", { name: /Nouvelle Campagne/i });
    fireEvent.click(openButton);

    // Vérifie que la modale est affichée avec ses champs
    expect(screen.getByText(/Créer une nouvelle campagne/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Ex: Lancement Album Vol. 2/i)).toBeInTheDocument();

    // Ferme la modale en cliquant sur le bouton "Annuler"
    const cancelButton = screen.getByRole("button", { name: /Annuler/i });
    fireEvent.click(cancelButton);

    // Vérifie que la modale est fermée
    expect(screen.queryByText(/Créer une nouvelle campagne/i)).not.toBeInTheDocument();
  });

  it("permet de remplir et de soumettre le formulaire pour ajouter une campagne", () => {
    render(<MarketingPage />);

    // Ouvre la modale
    fireEvent.click(screen.getByRole("button", { name: /Nouvelle Campagne/i }));

    // Remplit le champ du titre
    const titleInput = screen.getByPlaceholderText(/Ex: Lancement Album Vol. 2/i);
    fireEvent.change(titleInput, { target: { value: "Promo Single Été" } });

    // Remplit le champ du budget
    const budgetInput = screen.getByPlaceholderText(/Ex: 100 000/i);
    fireEvent.change(budgetInput, { target: { value: "200 000" } });

    // Soumet le formulaire
    const submitButton = screen.getByRole("button", { name: /Lancer la campagne/i });
    fireEvent.click(submitButton);

    // Vérifie que la modale s'est fermée après soumission
    expect(screen.queryByText(/Créer une nouvelle campagne/i)).not.toBeInTheDocument();

    // Vérifie que la nouvelle campagne apparaît dans la liste des campagnes en cours
    expect(screen.getByText("Promo Single Été")).toBeInTheDocument();
    expect(screen.getByText("Budget : 200 000 FCFA")).toBeInTheDocument();
  });
});