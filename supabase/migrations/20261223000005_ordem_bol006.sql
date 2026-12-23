-- BOL006 foi criada pelo painel sem ordem (0) e aparecia antes de tudo; passa a ser a última das bolsas.
update public.products set sort_order = 20 where code = 'BOL006' and sort_order = 0;
