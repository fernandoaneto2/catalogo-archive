-- Ordem dos headpieces: peças maiores primeiro, depois a mais simples, chapéu por último
update public.products set sort_order = case code when 'HEA004' then 21 when 'HEA002' then 22 when 'HEA003' then 23 end
where code in ('HEA002','HEA003','HEA004');
