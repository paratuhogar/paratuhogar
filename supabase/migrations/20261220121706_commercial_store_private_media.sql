-- Empty, private bucket. Upload and deletion use the Storage API exclusively.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pth-commercial-media', 'pth-commercial-media', false, 400000, array['image/jpeg']);
