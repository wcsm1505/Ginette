import XCTest

/// Joue une vraie partie dans le simulateur : vérifie que Stockfish, le livre d'ouvertures et les réseaux tournent dans l'application.
final class GinetteUITests: XCTestCase {
    private let app = XCUIApplication()

    override func setUp() { continueAfterFailure = false }

    private func photo(_ name: String) {
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }

    private func element(_ label: String) -> XCUIElement {
        app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS[c] %@", label)).firstMatch
    }

    /// Lien vers une section, dans la barre du bas ou sur l'accueil.
    private func tab(_ name: String) -> XCUIElement {
        app.webViews.links.matching(NSPredicate(format: "label == %@", name)).firstMatch
    }

    private func tap(_ square: String, on board: XCUIElement) {
        let file = CGFloat(square.utf8.first! - 97), rank = CGFloat(Int(String(square.last!))! - 1)
        board.coordinate(withNormalizedOffset: CGVector(dx: (file + 0.5) / 8, dy: (7.5 - rank) / 8)).tap()
    }

    func testPartieContreUnPersonnage() {
        app.launch()
        XCTAssertTrue(element("Suivre le Lapin").waitForExistence(timeout: 90), "l'accueil ne s'affiche pas")
        sleep(3)
        photo("0-accueil")
        tab("Jouer").tap()
        // Première ouverture : l'application demande d'abord le niveau du joueur.
        let level = element("Je connais les bases")
        XCTAssertTrue(level.waitForExistence(timeout: 40), "la question du niveau ne s'affiche pas")
        level.tap()
        let play = app.webViews.buttons.matching(NSPredicate(format: "label == %@", "Jouer")).firstMatch
        XCTAssertTrue(play.waitForExistence(timeout: 40), "l'écran de choix ne s'affiche pas")
        sleep(1)
        photo("1-choix")
        play.tap()

        let board = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label == %@", "Échiquier")).firstMatch
        XCTAssertTrue(board.waitForExistence(timeout: 15), "l'échiquier ne s'affiche pas")
        sleep(1)
        tap("e2", on: board)
        tap("e4", on: board)
        XCTAssertTrue(element("coup théorique").waitForExistence(timeout: 30), "le coup e4 n'est pas noté")
        XCTAssertTrue(element(" %").waitForExistence(timeout: 10), "la barre de qualité ne se remplit pas")
        photo("2-coup-theorique")

        // Réponse du personnage : réseau Maia dans un worker. Un coup noté s'appelle « Coup théorique e5 ».
        let reply = app.webViews.buttons.matching(NSPredicate(format: "label MATCHES '.*[a-h][1-8]'")).element(boundBy: 1)
        XCTAssertTrue(reply.waitForExistence(timeout: 30), "le personnage ne répond pas")
        sleep(2)

        // Deuxième coup : la partie continue après la réponse.
        tap("d1", on: board)
        tap("h5", on: board)
        sleep(4)
        photo("3-deuxieme-coup")
    }

    func testEcrans() {
        app.launch()
        XCTAssertTrue(element("Suivre le Lapin").waitForExistence(timeout: 90), "l'accueil ne s'affiche pas")
        for (name, title) in [("Ouvertures", "Explorateur"), ("Tactique", "La fourchette"), ("Finales", "Mat avec la dame"), ("Vieux livres", "Développer en sept coups"), ("Bulletin", "À travailler maintenant")] {
            let link = tab(name)
            XCTAssertTrue(link.waitForExistence(timeout: 40), "onglet \(name) introuvable")
            link.tap()
            XCTAssertTrue(element(title).waitForExistence(timeout: 20), "écran \(name) vide")
            sleep(1)
            photo("ecran-\(name)")
        }
    }
}
