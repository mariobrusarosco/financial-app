import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Loader2, Shapes } from 'lucide-react';
import { StarterSetCard } from '@/domains/classification/components/starter-set-card';
import { TypeMappingSection } from '@/domains/classification/components/type-mapping-section';
import { PageHeader } from '@/domains/global/components/page-header';
import { Tabs, TabsList, TabsTrigger } from '@/domains/ui-system/components/tabs';
import { Route } from '@/routes/(auth)/categories/index';
import {
  ClassificationDialog,
  type T_ClassificationDialog,
} from '../components/classification-dialog';
import { KindTreeCard } from '../components/kind-tree-card';
import { PeopleCard } from '../components/people-card';
import { TagMapping } from '../components/tag-mapping';
import { useClassification } from '../hooks';

export const CategoriesMainScreen = () => {
  const navigate = useNavigate();
  const { section = 'manage' } = Route.useSearch();

  return (
    <div className="space-y-6" data-ui="categories-screen">
      <PageHeader
        title="Categories"
        icon={Shapes}
        description="Categories, the groups they roll up into, and who each transaction is for."
        showAddButton={false}
      />
      <Tabs
        value={section}
        onValueChange={value =>
          void navigate({
            to: '/categories',
            search: { section: value as 'manage' | 'types' | 'mapping' },
          })
        }
      >
        <TabsList>
          <TabsTrigger value="manage">Manage</TabsTrigger>
          <TabsTrigger value="types">What goes where</TabsTrigger>
          <TabsTrigger value="mapping">Map old tags</TabsTrigger>
        </TabsList>
      </Tabs>
      {section === 'mapping' && <TagMapping />}
      {section === 'types' && <TypeMappingSection />}
      {section === 'manage' && <ManageSection />}
    </div>
  );
};

const ManageSection = () => {
  const { data, isLoading, isError } = useClassification();
  const [dialog, setDialog] = useState<T_ClassificationDialog | null>(null);
  const [startedEmpty, setStartedEmpty] = useState(false);

  if (isLoading) {
    return (
      <div className="grid place-items-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (isError || !data) {
    return <p className="py-10 text-center text-sm text-destructive">Could not load categories.</p>;
  }

  return (
    <>
      {data.categories.length === 0 && !startedEmpty && (
        <StarterSetCard onStartEmpty={() => setStartedEmpty(true)} />
      )}
      <div className="grid gap-6 xl:grid-cols-[1fr_1fr_20rem]">
        <KindTreeCard
          kind="expense"
          categories={data.categories}
          groups={data.groups}
          openDialog={setDialog}
        />
        <KindTreeCard
          kind="income"
          categories={data.categories}
          groups={data.groups}
          openDialog={setDialog}
        />
        <PeopleCard people={data.people} openDialog={setDialog} />
      </div>
      <ClassificationDialog dialog={dialog} onClose={() => setDialog(null)} />
    </>
  );
};
