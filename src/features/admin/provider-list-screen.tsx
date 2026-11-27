import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import tw from "twrnc";
import { AppText, HeadingText } from "@/components/app-ui";
import { useI18n } from "@/context/i18n-context";
import { useAdmin } from "./admin-session";
import { useReviewProviders } from "./badge-review-api";
import {
  AdminButton,
  AdminError,
  AdminField,
  AdminLoading,
  AdminPage,
  AdminPanel,
} from "./components/ui";

export default function ProviderListScreen() {
  const { generation } = useAdmin();
  return <ProviderList key={generation} />;
}

function ProviderList() {
  const { t, language } = useI18n();
  const router = useRouter();
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [pages, setPages] = useState([""]);
  const listing = useReviewProviders(search, pages[pages.length - 1]);
  const apply = (value: string) => {
    setInput(value);
    setSearch(value.trim());
    setPages([""]);
  };
  const page = listing.data;
  return (
    <AdminPage>
      <HeadingText accessibilityRole="header" style={tw`text-3xl font-bold`}>
        {t("reviewProviders")}
      </HeadingText>
      <AdminPanel>
        <AdminField
          label={t("reviewSearchField")}
          value={input}
          onChangeText={setInput}
          onSubmitEditing={() => apply(input)}
          maxLength={50}
          returnKeyType="search"
        />
        <View style={tw`flex-row gap-3 flex-wrap`}>
          <AdminButton label={t("reviewSearch")} onPress={() => apply(input)} />
          {search || input ? (
            <AdminButton
              label={t("reviewReset")}
              onPress={() => apply("")}
              secondary
            />
          ) : null}
          <AdminButton
            label={t("reviewRefresh")}
            onPress={() => void listing.refetch()}
            secondary
          />
        </View>
      </AdminPanel>
      {listing.error ? (
        <AdminError
          error={listing.error}
          retry={() => void listing.refetch()}
        />
      ) : !page ? (
        <AdminLoading />
      ) : !page.items.length ? (
        <AdminPanel title={t("reviewNothing")} />
      ) : (
        page.items.map((provider) => (
          <AdminPanel
            key={provider.id}
            title={provider.name}
            detail={provider.phone}
          >
            <AppText selectable>
              {provider.latestInvoice
                ? [
                    t("reviewLatest"),
                    provider.latestInvoice.reference,
                    t(provider.latestInvoice.badge),
                    new Date(provider.latestInvoice.createdAt).toLocaleString(
                      language === "bn" ? "bn-BD" : "en-GB",
                    ),
                  ].join(" · ")
                : t("reviewNoInvoice")}
            </AppText>
            <View style={tw`items-start`}>
              <AdminButton
                label={t("reviewOpen")}
                small
                secondary
                onPress={() =>
                  router.push({
                    pathname: "/admin/providers/[id]",
                    params: { id: provider.id },
                  })
                }
              />
            </View>
          </AdminPanel>
        ))
      )}
      {pages.length > 1 || page?.next ? (
        <View style={tw`flex-row gap-3 flex-wrap`}>
          <AdminButton
            label={t("reviewPrevious")}
            disabled={pages.length === 1}
            onPress={() => setPages(pages.slice(0, -1))}
            secondary
          />
          <AdminButton
            label={t("reviewNext")}
            disabled={!page?.next}
            onPress={() => {
              if (page?.next) setPages([...pages, page.next]);
            }}
            secondary
          />
        </View>
      ) : null}
    </AdminPage>
  );
}
