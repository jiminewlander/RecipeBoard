import SwiftUI
import UniformTypeIdentifiers

struct Recipe: Decodable, Identifiable {
    let id, title, notes, url, photo: String
    let ingredients, steps: [String]
    let rating: Int
    let favorite: Bool

    var image: UIImage? {
        guard let encoded = photo.split(separator: ",").last,
              let data = Data(base64Encoded: String(encoded)) else { return nil }
        return UIImage(data: data)
    }
}

struct Backup: Decodable {
    let version: Int
    let recipes: [Recipe]
}

@main
struct RecipeBoardApp: App {
    var body: some Scene { WindowGroup { Board() } }
}

final class Cookbook: ObservableObject {
    @Published var recipes: [Recipe] = []
    @Published var search = ""
    @Published var importing = false
    @Published var failed = false
    let file = URL.documentsDirectory.appending(path: "RecipeBoard.json")

    func load(_ url: URL) {
        let access = url.startAccessingSecurityScopedResource()
        defer { if access { url.stopAccessingSecurityScopedResource() } }
        do {
            let data = try Data(contentsOf: url)
            let backup = try JSONDecoder().decode(Backup.self, from: data)
            guard backup.version == 1,
                  backup.recipes.allSatisfy({ (0...5).contains($0.rating) }),
                  Set(backup.recipes.map(\.id)).count == backup.recipes.count
            else { throw CocoaError(.fileReadCorruptFile) }
            if url != file { try data.write(to: file, options: .atomic) }
            recipes = backup.recipes
        } catch { failed = true }
    }

}

struct Board: View {
    @StateObject private var model = Cookbook()

    var body: some View {
        NavigationStack {
            ScrollView {
                if model.recipes.isEmpty {
                    ContentUnavailableView("Your cookbook", systemImage: "book",
                        description: Text("Download a JSON backup from RecipeBoard and tap Import."))
                }
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 155))], spacing: 16) {
                    ForEach(model.recipes.filter { model.search.isEmpty || $0.title.localizedCaseInsensitiveContains(model.search) }) { recipe in
                        NavigationLink {
                            List {
                                if let image = recipe.image {
                                    Image(uiImage: image).resizable().scaledToFit()
                                }
                                Section("Ingredients") {
                                    ForEach(recipe.ingredients.indices, id: \.self) { i in Text(recipe.ingredients[i]) }
                                }
                                Section("Directions") {
                                    ForEach(recipe.steps.indices, id: \.self) { i in Text("\(i+1). \(recipe.steps[i])") }
                                }
                                Section("My notes") { Text(recipe.notes) }
                                if let link = URL(string: recipe.url), ["https","http"].contains(link.scheme) {
                                    Link("Original recipe", destination: link)
                                }
                            }.navigationTitle(recipe.title)
                        } label: {
                            VStack {
                                if let image = recipe.image {
                                    Image(uiImage: image).resizable().scaledToFit().clipShape(.rect(cornerRadius: 14))
                                }
                                Text((recipe.favorite ? "♥ " : "") + recipe.title).font(.headline)
                                Text(recipe.rating == 0 ? "To try" : String(repeating: "★", count: recipe.rating)).foregroundStyle(.orange)
                            }.padding(8).frame(maxWidth: .infinity).background(.green.opacity(0.08), in: .rect(cornerRadius: 18))
                        }.buttonStyle(.plain)
                    }
                }.padding()
            }
            .navigationTitle("RecipeBoard")
            .searchable(text: $model.search)
            .toolbar { Button("Import") { model.importing = true } }
            .fileImporter(isPresented: $model.importing, allowedContentTypes: [.json]) { result in
                if case .success(let url) = result { model.load(url) } else { model.failed = true }
            }
            .alert("Unable to open backup", isPresented: $model.failed) { Button("OK") {} }
            .task { if FileManager.default.fileExists(atPath: model.file.path) { model.load(model.file) } }
        }
    }
}
