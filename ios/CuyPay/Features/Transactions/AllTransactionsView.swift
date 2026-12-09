import SwiftUI

/// Historial completo de un bolsillo, agrupado por día, con búsqueda, filtro y paginación por cursor.
struct AllTransactionsView: View {
    let pocket: Currency

    @Environment(WalletStore.self) private var store
    @Environment(\.colorScheme) private var colorScheme
    @AppStorage(AppModel.hideAmountsKey) private var hideAmounts = false
    @State private var query = ""
    @State private var filter: TransactionFilter = .all
    @State private var isLoadingMore = false
    @State private var selectedTransaction: WalletTransaction? = nil

    private var filtered: [WalletTransaction] {
        store.transactions(for: pocket)
            .filter { filter.matches($0, pocket: pocket) }
            .filter {
                query.isEmpty
                    || $0.title.localizedStandardContains(query)
                    || ($0.subtitle?.localizedStandardContains(query) ?? false)
            }
    }

    var body: some View {
        let sections = DayGrouping.sections(for: filtered)
        ZStack {
            BrandBackground()
            List {
                Section {
                    filterBar
                }
                .listRowBackground(Color.clear)
                .listRowInsets(EdgeInsets(top: 4, leading: 0, bottom: 4, trailing: 0))
                .listRowSeparator(.hidden)

                if sections.isEmpty {
                    ContentUnavailableView(
                        query.isEmpty ? LocalizedStringKey("Sin movimientos") : LocalizedStringKey("Sin resultados"),
                        systemImage: "tray",
                        description: Text("Tus movimientos aparecerán aquí.")
                    )
                    .listRowBackground(Color.clear)
                }

                ForEach(sections) { section in
                    Section {
                        ForEach(section.items) { transaction in
                            Button {
                                selectedTransaction = transaction
                            } label: {
                                TransactionRow(transaction: transaction, pocket: pocket, hideAmounts: hideAmounts)
                            }
                            .buttonStyle(.plain)
                            .onAppear {
                                if transaction.id == filtered.last?.id {
                                    Task { await loadMore() }
                                }
                            }
                        }
                    } header: {
                        Text(verbatim: section.title)
                    }
                    .listRowBackground(Rectangle().fill(.thinMaterial))
                }

                if isLoadingMore {
                    HStack {
                        Spacer()
                        ProgressView()
                        Spacer()
                    }
                    .listRowBackground(Color.clear)
                }
            }
            .scrollContentBackground(.hidden)
        }
        .navigationTitle(pocket == .cop ? LocalizedStringKey("Movimientos COP") : LocalizedStringKey("Movimientos BRL"))
        .navigationBarTitleDisplayMode(.inline)
        .searchable(text: $query, prompt: Text("Buscar movimientos"))
        .refreshable {
            await store.refreshTransactions()
        }
        .task {
            if !store.hasLoadedOnce { await store.refreshAll() }
        }
        .sheet(item: $selectedTransaction) { txn in
            TransactionDetailSheet(transaction: txn, pocket: pocket)
        }
    }

    private var filterBar: some View {
        ScrollViewReader { proxy in
            ScrollView(.horizontal) {
                HStack(spacing: 8) {
                    ForEach(TransactionFilter.allCases) { item in
                        let selected = filter == item
                        Button {
                            withAnimation(.snappy(duration: 0.22)) {
                                filter = item
                                proxy.scrollTo(item, anchor: .center)
                            }
                        } label: {
                            HStack(spacing: 6) {
                                Image(systemName: item.systemImage)
                                    .font(.caption.weight(.semibold))
                                Text(item.title)
                                    .font(Theme.font(13.5, weight: .semibold, relativeTo: .footnote))
                                    .fixedSize(horizontal: true, vertical: false)
                            }
                            .padding(.horizontal, 14)
                            .padding(.vertical, 8)
                            .foregroundStyle(selected ? .white : Theme.ink)
                            .background(
                                selected
                                    ? Theme.blueSolid
                                    : (colorScheme == .dark ? Color.white.opacity(0.10) : Color(red: 242 / 255, green: 244 / 255, blue: 251 / 255)),
                                in: .capsule
                            )
                        }
                        .buttonStyle(.plain)
                        .id(item)
                    }
                }
                .padding(.horizontal, 2)
                .padding(.vertical, 2)
            }
            .scrollIndicators(.hidden)
        }
    }

    private func loadMore() async {
        guard !isLoadingMore, store.transactionsCursor != nil else { return }
        isLoadingMore = true
        await store.loadMoreTransactions()
        isLoadingMore = false
    }
}

#Preview {
    NavigationStack {
        AllTransactionsView(pocket: .cop)
    }
    .appEnvironment(.preview())
}
